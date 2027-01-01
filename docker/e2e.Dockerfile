FROM node:24
ENV TURBO_TELEMETRY_DISABLED=1 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Keep this version in step with @playwright/test in package-lock.json
RUN npx -y playwright@1.66.1 install --with-deps chromium
USER node
