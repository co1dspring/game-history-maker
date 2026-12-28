# -*- coding: utf-8 -*-
import json, os, sys, time, requests
sys.stdout.reconfigure(encoding='utf-8')
# display name overrides (bundle -> display)
FINAL = [
 # (source_json, key) 用 best 条目
 ('m2', ['com.zulong.yslzm.ios','com.netease.l30','com.gf.palacem5cncn.hwyios.app2','com.gf.p2pcncn.hwyios.app','com.baitian.pjg.swy',
   'com.netease.yjnsh','com.netease.fhl','com.happyelements.Sakicn','com.bmystu.peng','com.gf.wafcncn.hwyios.app','com.modo.huazhiwu',
   'com.hermes.h1gameop','com.tencent.hhw','com.Aligames.hhw','com.blade.bd','com.tencent.lzjd','com.tencent.tmgp.sskgame','com.hoolai.saintseiya',
   'com.denachina.g13002010.apple','com.jingxiu.pqsn','com.playcrab.kos.ios','com.tencent.lzhx','com.khorgas.hsdj','com.sy.dldllhsj',
   'com.sy.dpcqddzl','com.pwrd.zx.ios','com.tencent.wmsj','com.tencent.cyoutstl','com.seasun.jx3','com.pwrd.xxajh','com.netease.mduel',
   'com.netease.ms','com.joym.atmlegend2','com.shengqugames.qyn','com.youzu.xdmbj','com.tencent.YiRen','com.ustwo.monumentvalleychina',
   'com.ustwo.monumentvalley2china','e.itaotuo.shanhelvtan','com.tencent.tig','com.bilibili.nslg','com.Aligames.sgzhxdl','com.youzu.ss2game.ios',
   'com.lilithgames.rok.ios.offical','com.gof.china','com.tencent.tmgp.cod','com.netease.qrsj','com.tencent.tmgp.nz','com.tencent.tmgp.gnyx',
   'com.tencent.toaa','com.KaiLuo.Carrot4','com.kiloo.subwaysurf.cn','com.wepie.snakegame','com.hero.sm.ios.hero']),
 ('m3', ['com.pi.czrxdfirstly','com.netease.yhtj','com.tencent.rmcn','com.bairimeng.dmmdzz.ios','com.leiting.aobi','com.pwrd.tzy.mhxzx',
   'com.mq.cahx','com.xjhjwq.qc.ios','com.miHoYo.HSoDv2CN','com.netease.yysbwp','com.tencent.maplem','com.gf.p6cncn.hwyios.app',
   'com.tencent.tmgp.osgame','com.sanguosha.mjz','ioa.chenz.leisure.gn','com.ahyqnet.xddq','com.hortor.games.xyzw','com.funnygames.escape.zjy7',
   'com.yhhy.neon','com.fantablade.icey','com.funtoygame.cater.ios','com.bilibili.excalibur','com.ahyqnet.sgdbz','com.tzyz.meng.ios',
   'com.bilibili.heaven','com.shanghaileiyu.lsns']),
 ('m4', ['com.netease.yzsios','com.netease.yugioh','com.dragonest.autochess','com.tencent.timiaoe','com.tencent.zgqyz','com.s6.sgzzqb.cn',
   'com.popcap.ios.chs.PVZ2','com.gingluan.rock','com.cyou.game.brotherland','com.org.icesimba.vampire']),
]
src = {}
for f in ['m2','m3','m4']:
    d = json.load(open(f'_tmp2/{f}.json', encoding='utf-8'))
    for o in d:
        for c in ([o['best']] if o['best'] else []) + o['cands']:
            if c and c.get('bundle'):
                src.setdefault(c['bundle'], c)
entries = []
miss = []
for f, bundles in FINAL:
    for b in bundles:
        c = src.get(b)
        if not c: miss.append(b); continue
        fn = f'_tmp2/mob/{b}.src'
        if not os.path.exists(fn):
            try:
                r = requests.get(c['url'], timeout=40)
                if r.status_code == 200:
                    open(fn, 'wb').write(r.content); time.sleep(0.15)
                else:
                    miss.append(b); continue
            except Exception:
                miss.append(b); continue
        entries.append({'name': c['name'], 'bundle': b})
print('downloaded', len(entries), 'missing', miss)
json.dump(entries, open('_tmp2/mob_entries.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
