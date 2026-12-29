FROM ubuntu:22.04
# Patchy Linux AppImage 运行依赖（Qt 6.8 offscreen + 图像/GEGL 基础库）
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
    libgl1 libegl1 libxkbcommon0 libxkbcommon-x11-0 libx11-6 libxrender1 \
    libfontconfig1 libfreetype6 libdbus-1-3 libglx0 libgomp1 libharfbuzz0b \
    libpng16-16 libjpeg-turbo8 libtiff5 libwebp7 ca-certificates fonts-liberation fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /work
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq python3 python3-pil && rm -rf /var/lib/apt/lists/*
