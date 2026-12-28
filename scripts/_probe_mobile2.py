# -*- coding: utf-8 -*-
import json, re, sys, time, difflib, requests
sys.stdout.reconfigure(encoding='utf-8')
TERMS = [
 # —— 女性向 / 乙女 / 换装
 "以闪亮之名","绝对演绎","浮生为卿歌","凌云诺","食物语","摇光录","梦间集天鹅座","少女的王座",
 "遇见逆水寒","忘川风华录","偶像梦幻祭2","夜幕之下","猫之宿约者","璀璨星途","杜拉拉升职记","掌门太忙",
 "花之舞","灵猫传","世界之外","时空中的绘旅人",
 # —— IP 改编
 "航海王热血航线","航海王壮志雄心","航海王燃烧意志","死神 刀鸣","咒术回战 幻影夜行","鬼灭之刃",
 "七龙珠 激战传说","龙珠 Z 爆裂激战","宝可梦大集结","宝可梦大探险","圣斗士星矢","圣斗士星矢 正义传说",
 "灌篮高手","排球少年","蓝色监狱","刀剑神域","从零开始的异世界生活","妖精的尾巴","家庭教师","犬夜叉",
 "一拳超人 最强之男","龙族幻想","斗罗大陆 魂师对决","斗罗大陆 猎魂世界","斗破苍穹","诛仙","完美世界",
 "天龙八部2","剑网3无界","新笑傲江湖","漫威 未来之战","漫威终极逆转","奥特曼传奇英雄2","摩尔庄园",
 "植物大战僵尸2","射雕","庆余年","新盗墓笔记","狐妖小红娘","一人之下",
 # —— 三国 / SLG / 射击 / 热游
 "三国 谋定天下","三国志幻想大陆","少年三国志2","万国觉醒","无尽冬日","使命召唤手游","七日世界",
 "逆战未来","高能英雄","黎明觉醒 生机","保卫萝卜4","地铁跑酷","贪吃蛇大作战","创造与魔法",
 # —— 其他热门单机手游 / 工具向
 "中国式家长","纪念碑谷","纪念碑谷2","山河旅探","隐形守护者","勇敢的心 伟大战争","时空幻境",
]
BAD = ["助手","盒子","攻略","社区","营地","工具","陪玩","壁纸","加速器","云游戏","云·","云•","模拟器","交易","租号","图鉴","百科","礼包","直播","视频","浏览器"]
def norm(s):
    s = s.lower()
    s = re.sub(r'[\s:：\-—·!！?？,，.。、《》「」『』"“”()（）\[\]【】]', '', s)
    for w in ["手游","官方版","正版","官方","hd","高清版","新版本"]: s = s.replace(w, "")
    return s
def score(q, n):
    a, b = norm(q), norm(n or "")
    r = difflib.SequenceMatcher(None, a, b).ratio()
    if a in b or b in a: r = max(r, 0.85)
    return r
out = []
for term in TERMS:
    try:
        r = requests.get('https://itunes.apple.com/search', params={'term': term, 'country': 'cn', 'entity': 'software', 'limit': 6}, timeout=25).json().get('results', [])
    except Exception:
        r = []
    cands = []
    for x in r:
        name = x.get('trackName') or ''
        if any(b in name for b in BAD): continue
        cands.append({'name': name, 'seller': x.get('sellerName'), 'bundle': x.get('bundleId'), 'url': x.get('artworkUrl512'), 's': round(score(term, name), 2)})
    cands.sort(key=lambda c: -c['s'])
    best = cands[0] if cands else None
    out.append({'term': term, 'best': best, 'cands': cands[:3]})
    print(f"{term} -> {best['name'] if best else 'NONE'} [{best['s'] if best else ''}] {best['bundle'] if best else ''}")
    time.sleep(0.65)
json.dump(out, open('_tmp2/m2.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
weak = [o for o in out if not o['best'] or o['best']['s'] < 0.6]
print('\nWEAK:', len(weak))
for o in weak: print('  ', o['term'], '->', [(c['name'], c['s']) for c in o['cands'][:2]])
