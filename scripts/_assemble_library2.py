# -*- coding: utf-8 -*-
import base64, io, json, os, sys, time, glob, requests
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')

# ---------- 1) read existing 148 ----------
raw = open('data/games.js', encoding='utf-8').read()
head = raw[:raw.index('window.GAME_LIBRARY=')]
i = raw.index('['); j = raw.rindex(']')
old_items = json.loads(raw[i:j+1])
print('existing:', len(old_items))

# ---------- 2) mobile new (90) ----------
DISPLAY = {
 '食物语-陪伴版': '食物语', '航海王热血航线-正版授权': '航海王：热血航线', '航海王：燃烧意志-正版授权': '航海王：燃烧意志',
 '圣斗士星矢-官方正版(腾讯)': '圣斗士星矢', '灌篮高手 正版授权手游': '灌篮高手', '少年三国志2-周年庆': '少年三国志2',
 '地铁跑酷 - 冬日奇缘': '地铁跑酷', '贪吃蛇大作战®': '贪吃蛇大作战', '诛仙-共聚特色服': '诛仙', '花之舞-完美古风恋爱手游': '花之舞',
 '斗罗大陆:魂师对决': '斗罗大陆：魂师对决', '新仙剑奇侠传之挥剑问情-三周年': '新仙剑奇侠传之挥剑问情',
 '纸嫁衣7卿不负 - 中式悬疑剧情解谜游戏': '纸嫁衣7', '寻道大千-小妖砍树能修仙': '寻道大千', '艾希 - ICEY': '艾希',
 '植物大战僵尸2-新手狂欢季': '植物大战僵尸2', '青鸾繁华录：复古冒险游戏': '青鸾繁华录', '半世界之旅-古风恋爱养成游戏': '半世界之旅',
 '重返帝国-帝国时代正版合作': '重返帝国', '多多自走棋-全球同服公平竞技': '多多自走棋', '阴阳师：百闻牌': '阴阳师：百闻牌',
}
MOB_ALIAS = {
 '以闪亮之名':'以闪 闪亮之名','绝对演绎':'绝对','浮生为卿歌':'浮生','凌云诺':'凌云诺','食物语':'食物语 陪伴版',
 '遇见逆水寒':'遇逆','忘川风华录':'忘川','偶像梦幻祭2':'es2 偶像梦幻祭 梦之咲','夜幕之下':'夜幕之下','杜拉拉升职记':'杜拉拉',
 '花之舞':'花之舞','航海王：热血航线':'海贼王 热血航线 航热','航海王：壮志雄心':'海贼王 壮志雄心','航海王：燃烧意志':'海贼王 燃烧意志 航燃',
 '境·界 刀鸣':'死神 境界 刀鸣 bleach','龙珠激斗':'龙珠 七龙珠','圣斗士星矢':'圣斗士','圣斗士星矢：正义传说':'圣斗士 正义传说',
 '灌篮高手':'灌篮','排球少年：新的征程':'排球少年 排球','一拳超人：最强之男':'一拳超人 一拳','龙族幻想':'龙族',
 '斗罗大陆：魂师对决':'斗罗 魂师对决','斗罗大陆：猎魂世界':'斗罗 猎魂世界','斗破苍穹：斗帝之路':'斗破 斗破苍穹 斗帝','诛仙':'诛仙手游',
 '完美世界':'完美世界手游','天龙八部手游':'天龙八部 天龙','剑网3无界':'剑网3 剑网三 剑三 无界','新笑傲江湖':'笑傲江湖 新笑傲',
 '漫威对决':'漫威 marvel','漫威终极逆转':'漫威 终极逆转 marvel snap','奥特曼传奇英雄2':'奥特曼','庆余年':'庆余年','新盗墓笔记':'盗墓笔记 新盗墓',
 '一人之下':'一人之下','纪念碑谷':'monument valley','纪念碑谷2':'monument valley 2','山河旅探':'山河旅探','隐形守护者':'隐形守护者',
 '三国：谋定天下':'三谋 三国 谋定天下','三国志幻想大陆':'三幻 三国志幻想大陆','少年三国志2':'少三2 少年三国志','万国觉醒':'万国 rok',
 '无尽冬日':'whiteout','使命召唤手游':'使命召唤 cod codm','七日世界':'once human','逆战：未来':'逆战 逆战未来','高能英雄':'高能英雄',
 '黎明觉醒：生机':'黎明觉醒','保卫萝卜4':'保卫萝卜','地铁跑酷':'subway surf','贪吃蛇大作战':'贪吃蛇','创造与魔法':'创造与魔法',
 '超自然行动组':'超自然 超自然行动组','萤火突击':'萤火突击','失控进化':'失控进化','逃跑吧！少年':'逃跑吧 逃跑吧少年','奥比岛：梦想国度':'奥比岛',
 '梦幻新诛仙':'梦幻新诛仙','长安幻想':'长安幻想','新仙剑奇侠传之挥剑问情':'仙剑 仙剑奇侠传 挥剑问情','崩坏学园2':'崩坏学园 崩坏2 崩二',
 '阴阳师：百闻牌':'百闻牌','冒险岛：枫之传说':'冒险岛','浮生忆玲珑':'忆玲珑','王者万象棋':'万象棋','三国杀名将传':'三国杀 名将传',
 '我的休闲时光':'我的休闲时光','寻道大千':'寻道','咸鱼之王':'咸鱼之王','纸嫁衣7':'纸嫁衣','霓虹深渊：无限':'霓虹深渊','艾希':'icey',
 '猫之城':'猫之城','依露希尔：星晓':'依露希尔','时光大爆炸':'时光大爆炸','无尽梦回':'无尽梦回','炽焰天穹':'红烧天堂 heaven burns red',
 '雷索纳斯':'雷索纳斯','影之诗':'shadowverse','游戏王：决斗链接':'游戏王 ygo','多多自走棋':'自走棋','重返帝国':'重返帝国','鸿图之下':'鸿图之下',
 '三国志·战棋版':'三国志战棋版 战棋版','植物大战僵尸2':'pvz pvz2 植物大战僵尸','青鸾繁华录':'青鸾繁华录','半世界之旅':'半世界','月影别墅':'月影别墅',
}
YE_OVER = {'影之诗': 2016, '游戏王：决斗链接': 2016, '冒险岛：枫之传说': 2018, '纪念碑谷': 2014}
YEAR_FALLBACK = {'艾希': 2016, '隐形守护者': 2019, '山河旅探': 2023, '纪念碑谷': 2014, '纪念碑谷2': 2017, '月影别墅': 2022,
 '半世界之旅': 2019, '青鸾繁华录': 2020, '三国杀名将传': 2018, '我的休闲时光': 2023, '纸嫁衣7': 2024, '猫之城': 2022, '依露希尔：星晓': 2023,
 '艾希': 2016}

def enc(im):
    im = im.convert('RGB').resize((192, 192), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=82, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()

mob_entries = json.load(open('_tmp2/mob_entries.json', encoding='utf-8'))
mob_new = []
years_cache = {}
for e in mob_entries:
    disp = DISPLAY.get(e['name'], e['name'])
    b = e['bundle']
    y = years_cache.get(b)
    if y is None:
        try:
            r = requests.get('https://itunes.apple.com/lookup', params={'bundleId': b, 'country': 'cn'}, timeout=20).json()
            rd = r['results'][0].get('releaseDate') if r.get('results') else None
            y = int(rd[:4]) if rd else None
        except Exception:
            y = None
        time.sleep(0.12)
    if not y:
        y = YEAR_FALLBACK.get(disp)
        if not y:
            print('NO YEAR for', disp, b)
    ye = min(y, YE_OVER.get(disp, y)) if y else 0
    im = Image.open(f'_tmp2/mob/{b}.src')
    mob_new.append({'n': disp, 'a': MOB_ALIAS.get(disp, ''), 'y': y, 'ye': ye, 'i': enc(im)})
print('mobile new:', len(mob_new), 'no-year:', [m['n'] for m in mob_new if not m['y']])
names_old = {it['n'] for it in old_items}
dup = [m['n'] for m in mob_new if m['n'] in names_old]
print('dup with old:', dup)

# ---------- 3) PC new (54) ----------
PC_META = {}
for f in ['pc2.json', 'pc2c.json', 'pc2d.json']:
    try:
        d = json.load(open(f'_tmp2/{f}', encoding='utf-8'))
        for r in d:
            if r.get('ok') and r.get('appid'):
                PC_META[str(r['appid'])] = {'cn': r.get('cn'), 'year': r.get('year'), 'alias': r.get('alias', '')}
    except Exception: pass
PC_META['292030'] = {'cn': '巫师3', 'year': 2015, 'alias': '巫师 witcher'}
PC_META['2694490'] = {'cn': '流放之路2', 'year': 2024, 'alias': '流放之路 poe2 path of exile'}
PC_EXTRA_ALIAS = {
 '巫师3':'巫师三 witcher', '霍格沃茨之遗':'hogwarts 霍格沃茨', '生化危机4：重制版':'生化4 re4', '苏丹的游戏':'苏丹',
 '逃离鸭科夫':'鸭科夫', '光与影：33号远征队':'33号远征队 光与影 clair obscur', '明末：渊虚之羽':'明末 渊虚之羽',
 '天国：拯救2':'天国拯救 kcd2', '女神异闻录5皇家版':'p5r p5', '上古卷轴5：天际':'老滚5 天际 skyrim', '辐射4':'fallout',
 '黑暗之魂3':'黑魂3 黑暗之魂 ds3', '黎明杀机':'杀机 dbd', '极限竞速：地平线5':'地平线5 极限竞速', '刺客信条：奥德赛':'刺客信条 奥德赛 ac',
 '刺客信条：影':'刺客信条影 ac影', '漫威蜘蛛侠':'蜘蛛侠', '鬼泣5':'dmc5', '仁王2':'仁王 nioh', '生化危机2：重制版':'生化2 re2',
 '英灵神殿':'valheim', '古剑奇谭三':'古剑3 古剑奇谭', '泡姆泡姆':'popucom', '艾尔登法环：黑夜君临':'黑夜君临 nightreign',
 '无限机兵':'ai limit', '流放之路2':'poe2 path of exile', '战锤40K：星际战士2':'星际战士 战锤', '森林之子':'sons of the forest',
 '方舟：生存进化':'ark', '腐蚀':'rust', '蔚蓝':'celeste', '茶杯头':'cuphead', '无主之地3':'无主之地 borderlands',
 '死亡搁浅':'death stranding', '对马岛之魂':'对马岛 ghost of tsushima', '最后生还者':'美国末日 tlou', '神秘海域：盗贼传奇合辑':'神海 uncharted',
 '生化危机8：村庄':'生化8 re8 village', '星际战甲':'warframe', '城市：天际线':'天际线 skylines', '群星':'stellaris',
 '怪物猎人：崛起':'怪猎崛起 mhr', '潜水员戴夫':'dave', '幻兽帕鲁':'帕鲁 palworld', '致命公司':'lethal company',
 '神界：原罪2':'神界原罪', '命运2':'destiny', '战争雷霆':'战雷', '饥荒联机版':'饥荒 dst', '缺氧':'oni', '黎明杀机x':'',
}
pc_new = []
for p in sorted(glob.glob('_tmp2/pc2/*.png')):
    if p.endswith('.logo.png'): continue
    appid = os.path.basename(p)[:-4]
    meta = PC_META.get(appid)
    if not meta or not meta.get('cn'):
        print('NO META', appid); continue
    nm = meta['cn']; y = meta.get('year') or 2020
    al = PC_EXTRA_ALIAS.get(nm, meta.get('alias', ''))
    im = Image.open(p)
    pc_new.append({'n': nm, 'a': al, 'y': y, 'ye': y, 'i': enc(im)})
print('pc new:', len(pc_new), 'dup:', [p['n'] for p in pc_new if p['n'] in names_old])

# ---------- 4) split base / extra ----------
BASE_PC = ['巫师3', '霍格沃茨之遗', '生化危机4：重制版', '苏丹的游戏', '逃离鸭科夫', '光与影：33号远征队',
           '明末：渊虚之羽', '黎明杀机', '女神异闻录5皇家版', '极限竞速：地平线5', '刺客信条：奥德赛', '天国：拯救2']
pc_by = {p['n']: p for p in pc_new}
missing_pc = [n for n in BASE_PC if n not in pc_by]
if missing_pc: print('!! BASE_PC missing:', missing_pc)
base_pc = [pc_by[n] for n in BASE_PC if n in pc_by]
base_pc_names = {p['n'] for p in base_pc}
extra = [p for p in pc_new if p['n'] not in base_pc_names]
base = old_items + mob_new + base_pc
print('base:', len(base), 'extra:', len(extra))
print('extra names:', [e['n'] for e in extra])

def write_js(path, var, items):
    with open(path, 'w', encoding='utf-8') as f:
        f.write('/* 游戏图标库：图标来自 App Store 国区与 Steam 官方 logo，仅供个人娱乐制作梗图，版权归各游戏厂商所有 */\n')
        f.write(f'window.{var}=')
        json.dump(items, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')

write_js('data/games.js', 'GAME_LIBRARY', base)
write_js('data/games-extra.js', 'GAME_EXTRA', extra)
print('sizes:', os.path.getsize('data/games.js'), os.path.getsize('data/games-extra.js'))
