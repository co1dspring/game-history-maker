# -*- coding: utf-8 -*-
import json, os, re, sys, time, subprocess
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')

def curl_text(url):
    try:
        r = subprocess.run(['curl', '-s', '-L', '-m', '18', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', url], capture_output=True)
        return r.stdout.decode('utf-8', 'ignore')
    except Exception: return ''
def curl_bytes(url):
    try:
        r = subprocess.run(['curl', '-s', '-L', '-m', '18', '-A', 'Mozilla/5.0 Chrome/120', url], capture_output=True)
        return r.stdout
    except Exception: return b''

def compose(logo, size=512, bg_top=(38,44,60), bg_bot=(16,19,26)):
    g = np.linspace(0, 1, size)[:, None]
    arr = np.zeros((size, size, 3), dtype=np.float32)
    for c in range(3): arr[:, :, c] = (bg_top[c] * (1 - g) + bg_bot[c] * g)
    bg = Image.fromarray(arr.astype(np.uint8), 'RGB').convert('RGBA')
    lg = logo.crop(logo.getbbox())
    W = int(size * 0.78); H = int(size * 0.62)
    r = min(W / lg.width, H / lg.height)
    lg = lg.resize((max(1, int(lg.width * r)), max(1, int(lg.height * r))), Image.LANCZOS)
    a = np.asarray(lg).astype(np.float32)
    vis = a[a[..., 3] > 40]
    if len(vis) and vis[..., :3].mean() < 90:
        a[..., :3] = np.clip(a[..., :3] * 1.6 + 30, 0, 255)
        lg = Image.fromarray(a.astype(np.uint8), 'RGBA')
    bg.alpha_composite(lg, ((size - lg.width) // 2, (size - lg.height) // 2))
    return bg.convert('RGB')

def norm_title(t):
    t = re.sub(r'^在 Steam 上购买\s*', '', t)
    t = re.sub(r'^Steam 上的\s*', '', t)
    t = re.sub(r'^Save \d+% on\s*', '', t)
    t = re.sub(r'\s*立省 \d+%$', '', t)
    t = re.sub(r'\s*on Steam$', '', t)
    t = re.sub(r'\s*—.*$', '', t)
    return t.strip()

# (display_cn, [appid candidates], [expect substrings], year, alias)
TODO = [
 ('巫师3', ['292030'], ['巫师3', 'witcher 3'], 2015, '巫师 witcher'),
 ('神界：原罪2', ['435150'], ['神界', 'divinity'], 2017, '神界原罪2'),
 ('霍格沃茨之遗', ['990080'], ['霍格沃茨', 'hogwarts'], 2023, 'hogwarts 霍格沃茨'),
 ('极限竞速：地平线5', ['1551360'], ['地平线', 'forza horizon 5'], 2021, '地平线5'),
 ('黎明杀机', ['381210'], ['黎明杀机', 'dead by daylight'], 2016, '杀机 dbd'),
 ('命运2', ['1085660'], ['命运2', 'destiny 2'], 2017, '命运2'),
 ('战争雷霆', ['236390'], ['战争雷霆', 'war thunder'], 2013, '战雷'),
 ('饥荒联机版', ['322330'], ['饥荒', "don't starve together"], 2016, '饥荒'),
 ('缺氧', ['457140'], ['缺氧', 'oxygen not included'], 2019, '缺氧'),
 ('女神异闻录5皇家版', ['1687950'], ['女神异闻录5', 'persona 5 royal'], 2019, 'p5r 女神异闻录5'),
 ('刺客信条：影', ['3159330'], ['刺客信条', 'assassin'], 2025, 'ac影'),
 ('仁王2', ['1325200'], ['仁王', 'nioh'], 2020, '仁王'),
 ('中国式家长', ['1006890'], ['中国式家长', 'chinese parents'], 2018, '中国式家长'),
 ('苏丹的游戏', ['3117820'], ['苏丹', 'sultan'], 2025, '苏丹'),
 ('逃离鸭科夫', ['3167020'], ['鸭科夫', 'duckov'], 2025, '鸭科夫'),
 ('明末：渊虚之羽', ['2277560'], ['明末', 'wuchang'], 2025, '明末 渊虚之羽'),
 ('无主之地3', ['397540'], ['无主之地', 'borderlands 3'], 2019, '无主之地'),
 ('战锤40K：星际战士2', ['2183900'], ['星际战士', 'space marine'], 2024, '星际战士2'),
 ('流放之路2', ['2694490'], ['流放之路', 'path of exile'], 2024, 'poe2'),
 ('女王的游戏：盛世天下', ['4148240'], ['女王的游戏', '盛世天下'], 2025, '盛世天下'),
 ('火山的女儿', ['1926350', '1926340'], ['火山的女儿', 'volcano princess'], 2023, '火山的女儿'),
 ('泡姆泡姆', ['2543180', '3025670'], ['泡姆泡姆', 'popucom'], 2025, '泡姆泡姆'),
 ('影之刃零', ['4115450', '5041150', '3910040'], ['影之刃', 'phantom blade'], 2026, '影之刃零'),
 ('光与影：33号远征队', ['1903340', '3228520'], ['33号', 'clair obscur'], 2025, '33号远征队 光与影'),
 ('艾尔登法环：黑夜君临', ['2622380', '3531720'], ['黑夜君临', 'nightreign'], 2025, '黑夜君临'),
 ('天国：拯救2', ['1771300', '3368610'], ['天国', 'kingdom come'], 2025, '天国拯救2 kcd2'),
]
res = []
for cn, ids, expects, yr, alias in TODO:
    done = None
    for appid in ids:
        if os.path.exists(f'_tmp2/pc2/{appid}.png'):
            done = appid; break
    if done:
        print('SKIP', cn, done); res.append({'cn': cn, 'ok': True, 'appid': done, 'year': yr, 'alias': alias}); continue
    ok = False
    for appid in ids:
        html = curl_text(f'https://store.steampowered.com/app/{appid}/?cc=cn&l=schinese')
        m = re.search(r'<title>([^<]*)</title>', html)
        raw = m.group(1).strip() if m else ''
        t = norm_title(raw)
        if not any(e.lower() in t.lower() for e in expects):
            continue
        data = curl_bytes(f'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/logo.png')
        if data[:4] == b'\x89PNG':
            open(f'_tmp2/pc2/{appid}.logo.png', 'wb').write(data)
            compose(Image.open(f'_tmp2/pc2/{appid}.logo.png').convert('RGBA')).save(f'_tmp2/pc2/{appid}.png')
            print(f'OK   {cn} -> {appid} | {raw}'); ok = True
            res.append({'cn': cn, 'ok': True, 'appid': appid, 'title': raw, 'year': yr, 'alias': alias})
            break
        else:
            print(f'NOLOGO {cn} -> {appid} | {raw}')
    if not ok:
        print('MISS', cn, '|', ids)
        res.append({'cn': cn, 'ok': False})
json.dump(res, open('_tmp2/pc2d.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('OK:', sum(1 for r in res if r.get('ok')), '/', len(res))
