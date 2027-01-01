FROM eclipse-temurin:21-jdk-noble
# Build number from https://developer.android.com/studio (command line tools only)
ARG CMDLINE_TOOLS=14742923
ENV ANDROID_HOME=/opt/android ANDROID_SDK_ROOT=/opt/android
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates unzip git xz-utils \
 && curl -fsSL https://deb.nodesource.com/setup_24.x | bash - && apt-get install -y --no-install-recommends nodejs \
 && curl -fsSL -o /tmp/tools.zip "https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS}_latest.zip" \
 && mkdir -p $ANDROID_HOME/cmdline-tools && unzip -q /tmp/tools.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
 && yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses >/dev/null \
 && $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
RUN useradd --create-home builder && chown -R builder $ANDROID_HOME
USER builder
