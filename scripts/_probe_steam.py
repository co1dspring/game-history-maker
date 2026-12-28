# -*- coding: utf-8 -*-
import json, os, sys, time, requests
from PIL import Image, ImageDraw, ImageFont
import numpy as np
sys.stdout.reconfigure(encoding='utf-8')
OUT = '_tmp/pc'
os.makedirs(OUT, exist_ok=True)

GAMES = [
 ("英雄联盟手游? no", None),
 ("CS2 反恐精英", 730),
 ("DOTA2", 570),
 ("绝地求生", 578080),
 ("守望先锋2", 2357570),
 ("暗黑破坏神4", 2344520),
 ("永劫无间", 1203220),
 ("Apex英雄", 1172470),
 ("彩虹六号：围攻", 359550),
 ("绝地潜兵2", 553850),
 ("黑神话：悟空", 2358720),
 ("艾尔登法环", 1245620),
 ("博德之门3", 1086940),
 ("赛博朋克2077", 1091500),
 ("荒野大镖客：救赎2", 1174180),
 ("GTA5", 271590),
 ("怪物猎人：世界", 582010),
 ("怪物猎人：荒野", 2246340),
 ("只狼", 814380),
 ("战神4", 1593500),
 ("双人成行", 1426210),
 ("双影奇境", 2001120),
 ("星露谷物语", 413150),
 ("文明6", 289070),
 ("空洞骑士", 367520),
 ("空洞骑士：丝之歌", 1030300),
 ("小丑牌", 2379780),
 ("鹅鸭杀", 1568590),
 ("猛兽派对", 1260320),
 ("漫威争锋", 2767030),
 ("恐鬼症", 739630),
 ("戴森球计划", 1366540),
 ("鬼谷八荒", 1468810),
 ("太吾绘卷", 838350),
 ("黑帝斯", 1145360),
 ("求生之路2", 550),
 ("胡闹厨房2", 728880),
 ("帝国时代4", 1466860),
 ("战地2042", 1517290),
]

def compose(logo, size=512, bg_top=(38,44,60), bg_bot=(16,19,26)):
    # dark vertical gradient
    g = np.linspace(0, 1, size)[:, None]
    arr = np.zeros((size, size, 3), dtype=np.float32)
    for c in range(3):
        arr[:, :, c] = (bg_top[c] * (1 - g) + bg_bot[c] * g)
    bg = Image.fromarray(arr.astype(np.uint8), 'RGB').convert('RGBA')
    # trim transparent margins of logo
    bbox = logo.getbbox()
    lg = logo.crop(bbox)
    W = int(size * 0.78); H = int(size * 0.62)
    r = min(W / lg.width, H / lg.height)
    lg = lg.resize((max(1, int(lg.width * r)), max(1, int(lg.height * r))), Image.LANCZOS)
    # 有些 logo 是白/浅色，直接放；如过暗则提亮
    a = np.asarray(lg).astype(np.float32)
    vis = a[a[..., 3] > 40]
    if len(vis) and vis[..., :3].mean() < 90:
        a[..., :3] = np.clip(a[..., :3] * 1.6 + 30, 0, 255)
        lg = Image.fromarray(a.astype(np.uint8), 'RGBA')
    bg.alpha_composite(lg, ((size - lg.width) // 2, (size - lg.height) // 2))
    return bg.convert('RGB')

res = []
for name, appid in GAMES:
    if not appid: continue
    h = {'User-Agent': 'Mozilla/5.0'}
    info = {}
    try:
        d = requests.get('https://store.steampowered.com/api/appdetails', params={'appids': appid, 'l': 'schinese'}, timeout=20).json()
        info = d.get(str(appid), {}).get('data', {}) or {}
    except Exception as e:
        info = {}
    steam_name = info.get('name', '')
    logo = None
    try:
        rr = requests.get(f'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/logo.png', timeout=25, headers=h)
        if rr.status_code == 200 and rr.content[:4] == b'\x89PNG':
            open(f'{OUT}/{appid}.logo.png', 'wb').write(rr.content)
            logo = Image.open(f'{OUT}/{appid}.logo.png').convert('RGBA')
    except Exception as e:
        pass
    ok = False
    if logo:
        try:
            compose(logo).save(f'{OUT}/{appid}.png'); ok = True
        except Exception as e:
            print('compose err', appid, e)
    res.append({'appid': appid, 'name': name, 'steam_name': steam_name, 'logo': bool(logo), 'ok': ok})
    print(appid, name, '| steam:', steam_name, '| logo:', bool(logo))
    time.sleep(0.3)
json.dump(res, open('_tmp/_steam_probe.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
