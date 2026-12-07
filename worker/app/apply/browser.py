"""Tier C — Playwright autofill for Greenhouse, Lever and Workable.

Safety:
  • Screenshots are always captured for audit.
  • The final submit click only happens when `tier_c_enabled`, the user pressed
    Approve (`confirm=True`), and the instance is not in dry-run mode.
  • CAPTCHA / bot checks abort the flow and hand the application back to the user.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from app.apply.ats import greenhouse_parts, lever_parts, workable_parts
from app.apply.tier_a import ApplyOutcome
from app.core.config import settings
from app.core.logging import get_logger
from app.db import storage

logger = get_logger("ghostapply.apply.browser")

CAPTCHA_MARKERS = ("recaptcha", "hcaptcha", "cf-turnstile", "captcha")


def _split_name(profile: dict[str, Any], resume: dict[str, Any]) -> tuple[str, str]:
    parsed = resume.get("parsed") or {}
    full = (parsed.get("name") or profile.get("full_name") or "Applicant").strip()
    parts = full.split()
    return parts[0], " ".join(parts[1:]) or "-"


async def _fill(page: Any, selectors: list[str], value: str) -> bool:
    for selector in selectors:
        locator = page.locator(selector).first
        try:
            if await locator.count() > 0:
                await locator.fill(value)
                return True
        except Exception:
            continue
    return False


async def _upload(page: Any, selectors: list[str], pdf: bytes) -> bool:
    for selector in selectors:
        locator = page.locator(selector).first
        try:
            if await locator.count() > 0:
                await locator.set_input_files(
                    {"name": "resume.pdf", "mimeType": "application/pdf", "buffer": pdf}
                )
                return True
        except Exception:
            continue
    return False


def _screenshot_path(user_id: str, application_id: str) -> str:
    return f"{user_id}/screenshots/{application_id}.png"


async def submit_with_browser(
    *,
    job: dict[str, Any],
    profile: dict[str, Any],
    resume: dict[str, Any],
    application: dict[str, Any],
    resume_pdf: bytes | None,
    confirm: bool,
) -> ApplyOutcome:
    url = job.get("apply_url") or job.get("url") or ""
    ats = "greenhouse" if greenhouse_parts(url) else "lever" if lever_parts(url) else \
        "workable" if workable_parts(url) else "unknown"
    if ats == "unknown":
        return ApplyOutcome(False, "manual", "Unsupported portal for browser automation")

    first, last = _split_name(profile, resume)
    email = profile.get("email") or (resume.get("parsed") or {}).get("email") or ""
    phone = (resume.get("parsed") or {}).get("phone") or ""
    dry_run = settings.apply_dry_run or not confirm or not settings.tier_c_enabled

    try:
        from playwright.async_api import async_playwright

        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(headless=settings.playwright_headless)
            context = await browser.new_context(
                user_agent=settings.scrape_user_agent,
                viewport={"width": 1280, "height": 1600},
            )
            page = await context.new_page()
            await page.goto(url, wait_until="domcontentloaded", timeout=settings.playwright_timeout_ms)
            await page.wait_for_timeout(1500)

            content = (await page.content()).lower()
            if any(marker in content for marker in CAPTCHA_MARKERS):
                await browser.close()
                return ApplyOutcome(
                    False, "manual", "Portal shows a CAPTCHA — apply manually (we never bypass it)"
                )

            if ats == "greenhouse":
                await _fill(page, ["input[name=first_name]", "#first_name"], first)
                await _fill(page, ["input[name=last_name]", "#last_name"], last)
                await _fill(page, ["input[name=email]", "#email"], email)
                await _fill(page, ["input[name=phone]", "#phone"], phone)
                await _upload(page, ["input[type=file][name=resume]", "input[type=file]"], resume_pdf or b"")
            elif ats == "lever":
                await _fill(page, ["input[name=name]"], f"{first} {last}".strip())
                await _fill(page, ["input[name=email]"], email)
                await _fill(page, ["input[name=phone]"], phone)
                await _upload(page, ["input[name=resume]", "input[type=file]"], resume_pdf or b"")
            else:  # workable
                await _fill(page, ["input[name=firstname]", "#firstname"], first)
                await _fill(page, ["input[name=lastname]", "#lastname"], last)
                await _fill(page, ["input[name=email]", "#email"], email)
                await _fill(page, ["input[name=phone]", "#phone"], phone)
                await _upload(page, ["input[type=file]"], resume_pdf or b"")

            await _fill(
                page,
                ["textarea[name=cover_letter]", "textarea[name=comments]", "textarea"],
                application.get("cover_letter") or "",
            )

            screenshot = await page.screenshot(full_page=True)
            path = _screenshot_path(profile["id"], application["id"])
            try:
                storage.upload_bytes(path, screenshot, "image/png")
            except Exception as exc:
                logger.warning("screenshot upload failed: %s", exc)
                path = None  # type: ignore[assignment]

            if dry_run:
                await browser.close()
                return ApplyOutcome(
                    True,
                    "dry_run",
                    "Form filled and screenshot captured — submit disabled (approval/dry-run)",
                    screenshot_path=path,
                )

            submit = page.get_by_role("button", name=re.compile(r"submit|apply", re.I)).first
            if await submit.count() == 0:
                await browser.close()
                return ApplyOutcome(False, "manual", "Could not find the submit button", screenshot_path=path)
            await submit.click()
            await page.wait_for_timeout(4000)
            final_url = page.url
            final_content = (await page.content()).lower()

            await browser.close()

            if "error" in final_content and "required" in final_content:
                return ApplyOutcome(
                    False, "manual", "Form validation failed — review the screenshot", screenshot_path=path
                )
            if "captcha" in final_content:
                return ApplyOutcome(
                    False, "manual", "CAPTCHA appeared after submit — manual action needed",
                    screenshot_path=path,
                )
            return ApplyOutcome(
                True,
                "submitted",
                f"Browser submission completed ({urlparse(final_url).hostname})",
                screenshot_path=path,
            )
    except Exception as exc:
        logger.warning("Tier C failed: %s", exc)
        return ApplyOutcome(False, "failed", f"Browser automation failed: {exc}")
