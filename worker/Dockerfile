# Worker image — Python 3.12 + Chromium for Tier C autofill.
# The browsers are installed by Playwright itself so the driver version and the
# browser build always match (a common source of silent Tier C failures).
FROM python:3.12-slim-bookworm

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

WORKDIR /srv/ghostapply

# System libraries Chromium needs (fonts, nss, gtk, etc.) are pulled in by
# `playwright install --with-deps`. Install the Python project first so the
# dependency layer is cached independently of the app code.
COPY pyproject.toml ./
RUN pip install --upgrade pip && pip install .

COPY app ./app
RUN pip install . && playwright install --with-deps chromium

# Run as a non-root user; the Playwright base image convention is `pwuser`.
RUN useradd --create-home --uid 1001 ghostapply \
    && chown -R ghostapply:ghostapply /srv/ghostapply /ms-playwright
USER ghostapply

EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8001/health', timeout=4).status==200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
