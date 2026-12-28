# -*- coding: utf-8 -*-
"""足球/篮球手游 + Steam 知名体育游戏 入库：手游走 App Store 图标，Steam 走官方 logo（无 logo 的新作改用横幅合成方形图标）"""
import base64, io, json, os, re, sys, time, subprocess
import numpy as np
from PIL import Image, ImageFilter
sys.stdout.reconfigure(encoding='utf-8')

def enc(im):
    im = im.convert('RGB').resize((192, 192), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=82, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()

def curl_bytes(url):
    r = subprocess.run(['curl', '-s', '-L', '-m', '25', '-A', 'Mozilla/5.0 Chrome/120', url], capture_output=True)
    return r.stdout

def compose_logo(logo, size=512, bg_top=(38, 44, 60), bg_bot=(16, 19, 26)):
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

def square_from_header(im, size=512):
    im = im.convert('RGB')
    bg = im.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(18))
    bg = Image.eval(bg, lambda v: int(v * 0.55))
    w, h = im.size
    r = min(size / w, size / h)
    fg = im.resize((max(1, int(w * r)), max(1, int(h * r))), Image.LANCZOS)
    bg.paste(fg, ((size - fg.width) // 2, (size - fg.height) // 2))
    return bg

def usable_logo(data):
    if data[:4] != b'\x89PNG': return None
    try:
        im = Image.open(io.BytesIO(data)).convert('RGBA')
    except Exception:
        return None
    a = im.getchannel('A')
    lo, hi = a.getextrema()
    if not (lo < 40 and hi > 200): return None      # 需要真透明背景
    if im.getbbox() is None: return None
    return im

# ---------------- 手游 ----------------
MOB = [
 # (bundle, 显示名, 别名, 分类, 年)
 ('com.netease.pes', '实况足球', 'pes efootball 实况', ['竞技'], 2018),
 ('com.tencent.fifamobile', 'FC足球世界', 'fifa fc 足球世界 fifa足球世界', ['竞技'], 2018),
 ('com.netease.vlfcn', '绿茵信仰', '绿茵信仰 网易足球', ['竞技'], 2022),
 ('com.galasports.legendaryfootball.cn', '最佳球会', '最佳球会', ['竞技'], 2022),
 ('com.netease.wecc', '实况：王者集结', '实况王者集结 王者集结', ['竞技'], 2018),
 ('com.tencent.fo4m', 'FC Online M', 'fc online fo4 足球在线4 足球在线', ['竞技'], 2018),
 ('com.tencent.zqry2018', '全民冠军足球', '全民冠军足球 fifpro', ['竞技'], 2018),
 ('com.hoolai.capstones.hmzqfy', '豪门足球风云', '豪门足球风云', ['竞技'], 2017),
 ('com.galasports.championsfc.preplay', '最佳11人', '最佳十一人 最佳11人', ['竞技'], 2020),
 ('com.galasports.footballMaster', '足球大师黄金一代', '足球大师 黄金一代', ['竞技'], 2017),
 ('com.crazysports.xpro11', '梦幻足球世界', '梦幻足球 足球经理', ['竞技'], 2021),
 ('com.crazysports.szsyr', '足球大玩家', '足球大玩家', ['竞技'], 2024),
 ('com.dgames.g13002023.apple', '队长小翼：王牌对决', '足球小将 队长小翼 王牌对决', ['二游', '竞技'], 2025),
 ('com.gaeamobile.cn.dzxy', '队长小翼：最强十一人', '足球小将 队长小翼 最强十一人', ['二游', '竞技'], 2018),
 ('com.netease.allstar', '全明星街球派对', '全明星街球派对 街球派对 nba', ['竞技'], 2023),
 ('com.tencent.NBAMG', '最强NBA', '最强美职篮 最强nba nba', ['竞技'], 2017),
 ('com.tencent.allstar', '美职篮全明星', '美职篮全明星 nba 全明星 nba2k', ['竞技'], 2025),
 ('com.galasports.operablebasketball.cn', '美职篮巅峰对决', '美职篮巅峰对决 nba', ['竞技'], 2024),
 ('com.tencent.supernba2024', '热血美职篮', '热血美职篮 nba', ['竞技'], 2025),
 ('com.ztgame.jielan', '街篮', '街篮 街头篮球', ['竞技'], 2016),
 ('com.hermes.bgame', '热血街篮', '热血街篮', ['竞技'], 2020),
 ('com.dyyfgame.kuroko.cn', '黑子的篮球：街头对决', '黑子的篮球 黑篮', ['二游', '竞技'], 2025),
 ('com.racoondigi.jqys', '街球艺术', '街球艺术', ['竞技'], 2023),
 ('com.fserking.baskerking.cn', '篮下王者', '篮下王者', ['竞技'], 2023),
 ('com.jump.gljt', '灌篮军团', '灌篮军团', ['竞技'], 2024),
 ('com.galasports.basketball', 'NBA篮球大师', '篮球大师 nba篮球大师', ['竞技'], 2017),
 ('com.sagiteam.basketball', '单挑篮球', '单挑篮球', ['竞技'], 2020),
 ('com.lingxigames.lqsn.cn.ios', '篮球少女：飞跃巅峰', '篮球少女 飞跃巅峰', ['二游', '竞技'], 2026),
]
mob_src = {}
for o in json.load(open('_tmp/sports/mobile.json', encoding='utf-8')):
    for c in o['cands']:
        if c.get('bundle'): mob_src.setdefault(c['bundle'], c)
mob_new, mob_miss = [], []
for bundle, disp, alias, cats, yr in MOB:
    c = mob_src.get(bundle)
    if not c: mob_miss.append(disp); continue
    fn = f'_tmp/sports/mob/{bundle}.src'
    os.makedirs('_tmp/sports/mob', exist_ok=True)
    if not os.path.exists(fn):
        import requests
        r = requests.get(c['url'], timeout=40)
        if r.status_code != 200: mob_miss.append(disp); continue
        open(fn, 'wb').write(r.content); time.sleep(0.12)
    im = Image.open(fn)
    s = min(im.size)
    im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2))
    mob_new.append({'n': disp, 'a': alias, 'c': cats, 'y': yr, 'ye': yr, 'i': enc(im)})
print('mobile new:', len(mob_new), 'miss:', mob_miss)

# ---------------- Steam ----------------
PC = [
 # (appid, 显示名, 别名, 分类, 年)
 ('4080220', 'EA SPORTS FC 27', 'fc27 fc 足球', ['竞技', '单机'], 2026),
 ('3405690', 'EA SPORTS FC 26', 'fc26 fc 足球', ['竞技', '单机'], 2025),
 ('2669320', 'EA SPORTS FC 25', 'fc25 fc 足球', ['竞技', '单机'], 2024),
 ('2195250', 'EA SPORTS FC 24', 'fc24 fc 足球', ['竞技', '单机'], 2023),
 ('1811260', 'FIFA 23', 'fifa23 fifa 足球', ['竞技', '单机'], 2022),
 ('1665460', 'eFootball', 'efootball 实况足球 pes 实况', ['竞技', '单机'], 2021),
 ('2252570', '足球经理2024', 'fm2024 football manager 足球经理', ['单机'], 2023),
 ('4530370', '足球经理27', 'fm27 足球经理2027 football manager', ['单机'], 2026),
 ('4356430', 'NBA 2K27', 'nba2k27 2k27 篮球', ['竞技', '单机'], 2026),
 ('3472040', 'NBA 2K26', 'nba2k26 2k26 篮球', ['竞技', '单机'], 2025),
 ('2878980', 'NBA 2K25', 'nba2k25 2k25 篮球', ['竞技', '单机'], 2024),
 ('2338770', 'NBA 2K24', 'nba2k24 2k24 篮球', ['竞技', '单机'], 2023),
 ('1919590', 'NBA 2K23', 'nba2k23 2k23 篮球', ['竞技', '单机'], 2022),
 ('3717070', 'WWE 2K26', 'wwe2k26 摔角', ['竞技', '单机'], 2026),
 ('2878960', 'WWE 2K25', 'wwe2k25 摔角', ['竞技', '单机'], 2025),
 ('2315690', 'WWE 2K24', 'wwe2k24 摔角', ['竞技', '单机'], 2024),
 ('3059520', 'F1 25', 'f125 f1 赛车', ['竞技', '单机'], 2025),
 ('2488620', 'F1 24', 'f124 f1 赛车', ['竞技', '单机'], 2024),
 ('1849250', 'EA SPORTS WRC', 'wrc 拉力 赛车', ['竞技', '单机'], 2023),
 ('3940610', 'Madden NFL 27', 'madden27 橄榄球 nfl', ['竞技', '单机'], 2026),
 ('3230400', 'Madden NFL 26', 'madden26 橄榄球 nfl', ['竞技', '单机'], 2025),
 ('2582560', 'Madden NFL 25', 'madden25 橄榄球 nfl', ['竞技', '单机'], 2024),
 ('1785650', 'TopSpin 2K25', 'topspin 网球', ['竞技', '单机'], 2024),
 ('2290180', '极限国度', 'riders republic 极限运动', ['单机'], 2021),
 ('2395210', '托尼·霍克：职业滑板手1+2', 'thps 滑板 tony hawk', ['单机'], 2023),
 ('252950', '火箭联盟', 'rocket league 火箭联盟', ['竞技', '单机'], 2015),
]
pc_new, pc_miss = [], []
for appid, disp, alias, cats, yr in PC:
    logo = usable_logo(curl_bytes(f'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/logo.png'))
    if logo is not None:
        im = compose_logo(logo)
        mode = 'logo'
    else:
        hp = f'_tmp/sports/pc/{appid}_header.png'
        if not os.path.exists(hp):
            import requests
            d = None
            for cc in ['cn', 'us']:
                r = subprocess.run(['curl', '-s', '-L', '-m', '20', '-A', 'Mozilla/5.0 Chrome/120', f'https://store.steampowered.com/api/appdetails?appids={appid}&cc={cc}&l=schinese'], capture_output=True)
                try: d = json.loads(r.stdout.decode('utf-8', 'ignore') or '{}').get(appid, {}).get('data')
                except Exception: d = None
                if d: break
                time.sleep(0.3)
            if not d or not d.get('header_image'): pc_miss.append(disp); continue
            hb = curl_bytes(d['header_image'])
            open(hp, 'wb').write(hb)
        im = square_from_header(Image.open(hp))
        mode = 'header'
    pc_new.append({'n': disp, 'a': alias, 'c': cats, 'y': yr, 'ye': yr, 'i': enc(im)})
    print(f'  {disp} [{mode}]')
    time.sleep(0.25)
print('pc new:', len(pc_new), 'miss:', pc_miss)

# ---------------- 合并 ----------------
raw = open('data/games.js', encoding='utf-8').read()
head = raw[:raw.index('[')]
old = json.loads(raw[raw.index('['):raw.rindex(']') + 1])
names = {it['n'] for it in old}
add = [it for it in mob_new + pc_new if it['n'] not in names]
base = old + add
with open('data/games.js', 'w', encoding='utf-8') as f:
    f.write(head)
    json.dump(base, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')
print('base:', len(old), '->', len(base), 'added:', len(add))
print('size:', os.path.getsize('data/games.js'))
json.dump(add, open('_tmp/sports/added.json', 'w', encoding='utf-8'), ensure_ascii=False)
