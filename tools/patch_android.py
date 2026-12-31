#!/usr/bin/env python3
"""为 Android 工程应用国内镜像、竖屏、应用名与草莓熊图标补丁。
可在 npx cap add/sync android 之后重复运行（幂等）。
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
AND = ROOT / 'android'
MIRROR = 'https://mirrors.cloud.tencent.com/nexus/repository/maven-public/'
GRADLE_URL = 'https\\://mirrors.cloud.tencent.com/gradle/gradle-8.7-bin.zip'

# 1. 全局 Maven 镜像覆盖（含 Capacitor 子项目）
init = AND / 'init.gradle'
init.write_text(f'''allprojects {{
  buildscript {{
    repositories {{
      maven {{ url "{MIRROR}" }}
      mavenCentral()
    }}
  }}
  repositories {{
    maven {{ url "{MIRROR}" }}
    mavenCentral()
  }}
}}
''', encoding='utf-8')

# 2. 顶层 build.gradle 也替换 google()
bg = AND / 'build.gradle'
s = bg.read_text(encoding='utf-8').replace('google()', f'maven {{ url "{MIRROR}" }}')
import re
s = re.sub(r"classpath 'com\.android\.tools\.build:gradle:[^']+'", "classpath 'com.android.tools.build:gradle:8.7.2'", s)
bg.write_text(s, encoding='utf-8')

# 2b. 与 Capacitor 7 / Android SDK 35 对齐
var = AND / 'variables.gradle'
var.write_text('''ext {
    minSdkVersion = 23
    compileSdkVersion = 35
    targetSdkVersion = 35
    androidxActivityVersion = '1.9.2'
    androidxAppCompatVersion = '1.7.0'
    androidxCoordinatorLayoutVersion = '1.2.0'
    androidxCoreVersion = '1.15.0'
    androidxFragmentVersion = '1.8.5'
    coreSplashScreenVersion = '1.0.1'
    androidxWebkitVersion = '1.11.0'
    junitVersion = '4.13.2'
    androidxJunitVersion = '1.2.1'
    androidxEspressoCoreVersion = '3.6.1'
    cordovaAndroidVersion = '10.1.1'
}
''', encoding='utf-8')

# 2c. 应用包名与 build-tools 版本
ab = AND / 'app' / 'build.gradle'
a = ab.read_text(encoding='utf-8')
a = a.replace('namespace = "com.getcapacitor.myapp"', 'namespace = "com.liqingfeng111.lingqi"')
a = a.replace('applicationId "com.getcapacitor.app"', 'applicationId "com.liqingfeng111.lingqi"')
if 'buildToolsVersion' not in a:
    a = a.replace('compileSdk = rootProject.ext.compileSdkVersion',
                  'compileSdk = rootProject.ext.compileSdkVersion\n    buildToolsVersion = "35.0.0"')
ab.write_text(a, encoding='utf-8')

ma = AND / 'app' / 'src' / 'main' / 'java' / 'com' / 'liqingfeng111' / 'lingqi' / 'MainActivity.java'
ma.parent.mkdir(parents=True, exist_ok=True)
ma.write_text('package com.liqingfeng111.lingqi;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n', encoding='utf-8')
old_ma = AND / 'app' / 'src' / 'main' / 'java' / 'com' / 'getcapacitor' / 'myapp' / 'MainActivity.java'
if old_ma.exists(): old_ma.unlink()

# 3. Gradle wrapper 与缓存路径兼容
gw = AND / 'gradle' / 'wrapper' / 'gradle-wrapper.properties'
if gw.exists():
    t = gw.read_text(encoding='utf-8')
    import re
    t = re.sub(r'distributionUrl=.*', f'distributionUrl={GRADLE_URL}', t)
    gw.write_text(t, encoding='utf-8')

gp = AND / 'gradle.properties'
if 'android.overridePathCheck=true' not in gp.read_text(encoding='utf-8'):
    with gp.open('a', encoding='utf-8') as f:
        f.write('\nandroid.overridePathCheck=true\n')

# 4. 应用名
st = AND / 'app' / 'src' / 'main' / 'res' / 'values' / 'strings.xml'
st.write_text('''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">灵契·物华新章</string>
    <string name="title_activity_main">灵契·物华新章</string>
    <string name="package_name">com.liqingfeng111.lingqi</string>
    <string name="custom_url_scheme">com.liqingfeng111.lingqi</string>
</resources>
''', encoding='utf-8')

# 5. 竖屏锁定
mf = AND / 'app' / 'src' / 'main' / 'AndroidManifest.xml'
m = mf.read_text(encoding='utf-8')
if 'android:screenOrientation' not in m:
    m = m.replace('android:exported="true">', 'android:screenOrientation="portrait"\n            android:exported="true">')
    mf.write_text(m, encoding='utf-8')

# 6. 草莓熊图标
src = Image.open(ROOT / 'public' / 'assets' / 'bg' / 'strawberry_bear_icon.png').convert('RGBA')
res = AND / 'app' / 'src' / 'main' / 'res'
sizes = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}
for folder, (sz, fg) in sizes.items():
    d = res / f'mipmap-{folder}'
    if not d.exists(): continue
    canvas = Image.new('RGBA', (sz, sz), (16, 40, 36, 255))
    dr = ImageDraw.Draw(canvas)
    dr.ellipse((2, 2, sz - 3, sz - 3), outline=(201, 164, 92, 255), width=max(1, sz // 32))
    im = src.copy(); im.thumbnail((int(sz * 0.84), int(sz * 0.84)))
    canvas.alpha_composite(im, ((sz - im.width) // 2, (sz - im.height) // 2))
    for name in ('ic_launcher.png', 'ic_launcher_round.png'):
        canvas.save(d / name)
    fgCanvas = Image.new('RGBA', (fg, fg), (0, 0, 0, 0))
    f_im = src.copy(); f_im.thumbnail((int(fg * 0.60), int(fg * 0.60)))
    fgCanvas.alpha_composite(f_im, ((fg - f_im.width) // 2, (fg - f_im.height) // 2))
    fgCanvas.save(d / 'ic_launcher_foreground.png')
bgc = res / 'values' / 'ic_launcher_background.xml'
if bgc.exists():
    bgc.write_text(bgc.read_text(encoding='utf-8').replace('#FFFFFF', '#102824'), encoding='utf-8')

print('Android project patched (mirror, portrait, name, strawberry bear icon)')
