# -*- coding: utf-8 -*-
import json, os, sys, time, io, requests
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
os.makedirs('_tmp/mobile', exist_ok=True)

WHITELIST = {
 'com.miHoYo.Yuanshen':'原神','com.miHoYo.bh3':'崩坏3','com.miHoYo.hkrpg':'崩坏：星穹铁道','com.miHoYo.Nap':'绝区零',
 'com.hypergryph.arknights':'明日方舟','com.hypergryph.endfield':'明日方舟：终末地','com.kurogame.mingchao':'鸣潮',
 'com.bluepoch.m.reverse1999':'重返未来：1999','com.RoamingStar.BlueArchive':'蔚蓝档案','com.kurogame.haru.hero':'战双帕弥什',
 'com.yongshi.tenojo.ios':'深空之眼','com.seasun.projectsnow.apple':'尘白禁区','com.Sunborn.SnqxExilium':'少女前线2：追放',
 'com.sunborn.neuralcloud.cn':'少女前线：云图计划','com.bilibili.azurlane':'碧蓝航线','com.bilibili.fatego':'Fate/Grand Order',
 'com.netease.onmyoji':'阴阳师','com.netease.moba':'决战！平安京','com.zy.wqmt.cn':'无期迷途','com.tencent.gate':'白荆回廊',
 'com.bilibili.wuhuamixin':'物华弥新','com.megagame.CrossCoreI':'交错战线','com.yingche.qnzl':'千年之旅','com.leiyan.mdjl':'锚点降临',
 'com.bilibili.umamusu':'闪耀！优俊少女','com.bilibili.priconne':'公主连结Re:Dive','com.bilibili.snake':'坎公骑冠剑',
 'com.pwrd.huanta':'幻塔','com.pwrd.yh.ios':'异环','com.hero.dna.ios':'二重螺旋','com.RoamingStar.StellaSora':'星塔旅人',
 'com.moonton.silverblood.cn':'银与绯','com.tencent.nikke':'胜利女神：新的希望','com.hermes.mk':'初音未来：缤纷舞台',
 'com.bilibili.star':'BanG Dream! 少女乐团派对','com.xd.musedash':'喵斯快跑','games.Pigeon.Phigros':'Phigros','com.xd.arcaea.ioscn':'Arcaea',
 'com.netease.party':'蛋仔派对','com.tencent.letsgo':'元梦之星','com.tencent.smoba':'王者荣耀','com.tencent.ngr':'王者荣耀世界',
 'com.tencent.tmgp.pubgmhd':'和平精英','com.tencent.jkchess':'金铲铲之战','com.tencent.lolm':'英雄联盟手游','com.tencent.tmgp.dfm':'三角洲行动',
 'com.tencent.mf.uam':'暗区突围','com.netease.l22naraka':'永劫无间','com.netease.nshm':'逆水寒','com.netease.clx':'一梦江湖',
 'com.tencent.wuxia':'天涯明月刀','com.tencent.KiHan':'火影忍者','com.netease.id5':'第五人格','com.netease.TomJerry':'猫和老鼠',
 'com.netease.sky':'光·遇','com.netease.mc':'我的世界','com.minitech.miniworld':'迷你世界','com.juzi.balls':'球球大作战',
 'com.xd.Sausage':'香肠派对','com.ChillyRoom.DungeonShooter':'元气骑士','com.chillyroom.soulknightprequel':'元气骑士前传',
 'com.chillyroom.otherworld':'战魂铭人','com.tipsworks.ios.pascalswager':'帕斯卡契约','com.bilibili.deadcells.ios':'重生细胞',
 'com.bilibili.warmsnow':'暖雪','com.yomob.yyzy':'月圆之夜','com.funnygames.escape.wjmj':'纸嫁衣','com.idreamsky.terraria':'泰拉瑞亚',
 'com.cis.jiangnan.cn':'江南百景图','com.tencent.fiftyone.yc':'桃源深处有人家','com.papegames.infinitynikki':'无限暖暖',
 'com.papegames.nn4.cn':'闪耀暖暖','com.tencent.qjnn':'奇迹暖暖','com.papegames.evol':'恋与制作人','com.papegames.lysk':'恋与深空',
 'com.tencent.light':'光与夜之恋','com.miHoYo.wd':'未定事件簿','com.netease.skzdhlr':'时空中的绘旅人','com.hermes.ygame1':'花亦山心之月',
 'com.lingxigames.yuan.cn.ios':'如鸢','com.netease.sjzw':'世界之外','com.netease.my':'梦幻西游','com.netease.dhxy':'大话西游',
 'com.gbits.atm.ios':'问道','com.netease.qnyh':'倩女幽魂','com.netease.mrzh':'明日之后','com.s3.sgzzlb.cn':'三国志·战略版',
 'com.netease.stzb':'率土之滨','com.happyelements.1OSAnimal':'开心消消乐','com.tencent.ioshlddz':'欢乐斗地主',
 'com.tencent.game.rhythmmaster':'节奏大师','com.tencent.nrc':'洛克王国：世界','com.manjuu.promilia.ios':'蓝色星原：旅谣',
 'com.miHoYo.Planet':'星布谷地','com.happyelements.silverpalace.apple':'白银之城','com.netease.yyslscn':'燕云十六声',
 'com.zlongame.eversoul.cn':'空灵诗篇','com.blizzard.wtcg.cn.hearthstone':'炉石传说','com.tencent.tmgp.codev':'无畏契约：源能行动',
 'com.tencent.tmgp.cf':'穿越火线：枪战王者','com.tencent.cdnf':'地下城与勇士：起源','com.gameabc.sgsiphone':'三国杀',
 'com.netease.lrs':'狼人杀','com.supercell.magic.china':'部落冲突','com.supercell.scroll.china':'部落冲突：皇室战争',
 'com.supercell.laser-cn':'荒野乱斗',
}
probe = json.load(open('_tmp/_mobile_probe.json', encoding='utf-8'))
by_bundle = {}
for o in probe:
    for c in ([o['best']] if o['best'] else []) + o['cands']:
        if c and c.get('bundle') and c['bundle'] not in by_bundle:
            by_bundle[c['bundle']] = c
entries = []
miss = []
for bundle, name in WHITELIST.items():
    c = by_bundle.get(bundle)
    if not c:
        miss.append((name, bundle)); continue
    fn = f"_tmp/mobile/{bundle}.src"
    if not os.path.exists(fn):
        try:
            r = requests.get(c['url'], timeout=40)
            if r.status_code == 200:
                open(fn, 'wb').write(r.content)
            else:
                miss.append((name, bundle)); continue
            time.sleep(0.2)
        except Exception as e:
            miss.append((name, bundle)); continue
    entries.append({'name': name, 'bundle': bundle})
print('downloaded', len(entries), 'missing', miss)
json.dump(entries, open('_tmp/_mobile_entries.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
