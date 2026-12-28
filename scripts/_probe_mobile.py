# -*- coding: utf-8 -*-
import json, re, sys, time, difflib, requests, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')

TERMS = [
 # 二游 / 二次元
 "原神","崩坏3","崩坏 星穹铁道","绝区零","明日方舟","明日方舟 终末地","鸣潮","重返未来1999","蔚蓝档案",
 "战双帕弥什","深空之眼","尘白禁区","少女前线","少女前线2 追放","少女前线 云图计划","碧蓝航线",
 "命运 冠位指定","阴阳师","决战 平安京","无期迷途","白荆回廊","物华弥新","归龙潮","新月同行",
 "交错战线","千年之旅","雾境序列","锚点降临","闪耀 优俊少女","公主连结","坎公骑冠剑","幻塔",
 "异环","二重螺旋","星塔旅人","黑色信标","银与绯","望月","胜利女神 新的希望","初音未来 缤纷舞台",
 "BanG Dream 少女乐团派对","喵斯快跑","Phigros","韵律源点",
 # 竞技 / 派对 / 射击
 "蛋仔派对","元梦之星","王者荣耀","王者荣耀世界","和平精英","金铲铲之战","英雄联盟手游",
 "三角洲行动","暗区突围","永劫无间","逆水寒","一梦江湖","天涯明月刀","火影忍者","第五人格",
 "猫和老鼠","光遇","我的世界","迷你世界","球球大作战","香肠派对",
 # 肉鸽 / 独立 / 单机手游
 "元气骑士","元气骑士前传","战魂铭人","帕斯卡契约","重生细胞","暖雪","月圆之夜","纸嫁衣",
 "泰拉瑞亚","星露谷物语","饥荒",
 # 模拟经营 / 女性向 / 休闲
 "江南百景图","桃源深处有人家","无限暖暖","闪耀暖暖","奇迹暖暖","恋与制作人","恋与深空",
 "光与夜之恋","未定事件簿","时空中的绘旅人","花亦山心之月","哈利波特 魔法觉醒","如鸢","世界之外",
 # MMO / 经典
 "梦幻西游","大话西游","问道","倩女幽魂","明日之后","三国志 战略版","率土之滨","开心消消乐",
 "欢乐斗地主","节奏大师",
 # 2025-2026 新游
 "洛克王国 世界","蓝色星原","星布谷地","白银之城","燕云十六声","二重螺旋","空灵诗篇",
]
BAD = ["助手","盒子","攻略","社区","营地","工具","陪玩","壁纸","加速器","云游戏","云·","云•","云.","模拟器","交易","租号","攻略","地图","图鉴","百科","客服","助手"]
BAD_SUFFIX = ["云"]

def norm(s):
    s = s.lower()
    s = re.sub(r'[\s:：\-—·!！?？,，.。、《》「」『』"“”()（）\[\]【】]', '', s)
    for w in ["手游","官方版","正版","官方","hd","高清版"]:
        s = s.replace(w, "")
    return s

def score(q, name):
    nq, nt = norm(q), norm(name or "")
    base = difflib.SequenceMatcher(None, nq, nt).ratio()
    if nq in nt or nt in nq: base = max(base, 0.85)
    return base

out = []
for term in TERMS:
    try:
        r = requests.get('https://itunes.apple.com/search', params={'term': term, 'country': 'cn', 'entity': 'software', 'limit': 6}, timeout=25)
        res = r.json().get('results', [])
    except Exception as e:
        res = []
    cands = []
    for x in res:
        name = x.get('trackName') or ''
        if any(b in name for b in BAD): continue
        cands.append({'name': name, 'seller': x.get('sellerName'), 'bundle': x.get('bundleId'),
                      'url': x.get('artworkUrl512'), 'id': x.get('trackId'), 's': round(score(term, name), 2)})
    cands.sort(key=lambda c: -c['s'])
    best = cands[0] if cands else None
    out.append({'term': term, 'best': best, 'cands': cands[:3]})
    print(f"{term} -> {best['name'] if best else 'NONE'} [{best['s'] if best else ''}] {best['bundle'] if best else ''}")
    time.sleep(0.7)

json.dump(out, open('_tmp/_mobile_probe.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
weak = [o for o in out if not o['best'] or o['best']['s'] < 0.6]
print('\nWEAK/MISSING:', len(weak))
for o in weak:
    print('  ', o['term'], '->', [ (c['name'], c['s']) for c in o['cands'][:2] ])
