# -*- coding: utf-8 -*-
import json, sys, time, requests
sys.stdout.reconfigure(encoding='utf-8')
TERMS = [
 # —— 足球手游
 "实况足球", "FC足球世界", "FIFA足球世界", "绿茵信仰", "最佳球会", "实况王者集结", "实况球会经理",
 "全民冠军足球", "豪门足球风云", "足球经理", "街头足球", "队长小翼 王牌对决", "自由足球", "决战十一人",
 "绿茵王朝", "足球大逆袭", "最佳11人", "中超风云", "实况俱乐部", "超级足球明星",
 # —— 篮球手游
 "全明星街球派对", "最强NBA", "美职篮全明星", "美职篮巅峰对决", "街头篮球", "热血街篮",
 "黑子的篮球 街头对决", "青春篮球", "篮球大师", "街球艺术", "篮下王者", "灌篮军团", "NBA LIVE",
 "篮球少女", "灌篮高手", "NBA2K", "篮球计划", "全明星篮球",
]
BAD = ["助手","盒子","攻略","社区","营地","工具","陪玩","壁纸","加速器","云游戏","云·","云•","模拟器","交易","租号","图鉴","百科","礼包","直播","视频","浏览器","比分","彩票","资讯","新闻","数据"]
out = []
for term in TERMS:
    try:
        r = requests.get('https://itunes.apple.com/search', params={'term': term, 'country': 'cn', 'entity': 'software', 'limit': 8}, timeout=25).json().get('results', [])
    except Exception as e:
        print('ERR', term, e); r = []
    cands = []
    for x in r:
        name = x.get('trackName') or ''
        if any(b in name for b in BAD): continue
        cands.append({'name': name, 'seller': x.get('sellerName'), 'bundle': x.get('bundleId'),
                      'date': (x.get('releaseDate') or '')[:10], 'url': x.get('artworkUrl512')})
    out.append({'term': term, 'cands': cands})
    print(f"== {term}")
    for c in cands[:6]:
        print(f"   {c['date']} | {c['name']} | {c['seller']} | {c['bundle']}")
    time.sleep(0.55)
json.dump(out, open('_tmp/sports/mobile.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
