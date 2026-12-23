import type { DungeonDef } from '../types'

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'forest',
    name: '格兰之森·废墟',
    subtitle: '藤蔓吞没的旧哨站',
    theme: 'forest',
    recommend: '推荐等级 8+',
    lootNote: '特色掉落：霸主/不朽神话倾向 · 史诗防具套（史诗品级）· 神话碎片',
    desc: '哨站每次进入都会改道：每房 6-11 只怪随机混搭，还有身后伏击；精英会放范围圈、残血狂暴。击杀掉神话碎片/无限核心，可制造神话与无限装备。尽头是酋长格鲁尔。',
    difficulties: [
      { id: 'normal', name: '普通', hp: 1, atk: 1, luck: 0 },
      { id: 'hard', name: '困难', hp: 1.58, atk: 1.32, luck: 1 },
    ],
    rooms: [
      {
        name: '藤蔓外缘',
        spawns: [
          { id: 'goblin_spear', x: 640, z: 90 },
          { id: 'goblin_spear', x: 820, z: 210 },
          { id: 'goblin_gun', x: 980, z: 140 },
          { id: 'goblin_spear', x: 1160, z: 180 },
        ],
      },
      {
        name: '崩塌回廊',
        spawns: [
          { id: 'goblin_gun', x: 620, z: 80 },
          { id: 'goblin_gun', x: 860, z: 220 },
          { id: 'goblin_spear', x: 1040, z: 120 },
          { id: 'minotaur', x: 1320, z: 170 },
          { id: 'goblin_spear', x: 1500, z: 90 },
        ],
      },
      {
        name: '兽骨祭场',
        spawns: [
          { id: 'minotaur', x: 700, z: 110 },
          { id: 'goblin_gun', x: 920, z: 220 },
          { id: 'goblin_spear', x: 1080, z: 80 },
          { id: 'minotaur', x: 1360, z: 180 },
          { id: 'goblin_gun', x: 1540, z: 130 },
        ],
      },
      {
        name: '酋长大厅',
        boss: true,
        spawns: [
          { id: 'boss_goblin', x: 1120, z: 150 },
          { id: 'goblin_gun', x: 780, z: 80 },
          { id: 'goblin_gun', x: 780, z: 230 },
        ],
      },
    ],
  },
  {
    id: 'factory',
    name: '天界机械工厂·深渊',
    subtitle: '仍在运转的天界产线',
    theme: 'factory',
    recommend: '推荐等级 16+',
    lootNote: '特色掉落：处刑/风暴神话倾向 · 史诗防具套 · 无限核心',
    desc: '产线每次进入都会改道：深渊每房 8-12 只怪，狙击、布雷、维修机与自爆兵混搭伏击，精英范围圈与首领狂暴更密。材料掉落最丰厚，尽头是机甲领主。',
    difficulties: [{ id: 'abyss', name: '深渊', hp: 1.78, atk: 1.4, luck: 2 }],
    rooms: [
      {
        name: '组装通道',
        spawns: [
          { id: 'suicide', x: 600, z: 150 },
          { id: 'suicide', x: 820, z: 90 },
          { id: 'sentry', x: 1040, z: 200 },
          { id: 'sentry', x: 1260, z: 110 },
          { id: 'suicide', x: 1400, z: 180 },
        ],
      },
      {
        name: '熔炉回廊',
        spawns: [
          { id: 'sentry', x: 640, z: 100 },
          { id: 'mech_guard', x: 980, z: 160 },
          { id: 'suicide', x: 1200, z: 80 },
          { id: 'suicide', x: 1280, z: 230 },
          { id: 'sentry', x: 1500, z: 150 },
        ],
      },
      {
        name: '护卫机库',
        spawns: [
          { id: 'mech_guard', x: 720, z: 150 },
          { id: 'sentry', x: 960, z: 80 },
          { id: 'sentry', x: 1100, z: 230 },
          { id: 'mech_guard', x: 1380, z: 140 },
          { id: 'suicide', x: 1560, z: 200 },
        ],
      },
      {
        name: '领主核心',
        boss: true,
        spawns: [{ id: 'boss_mech', x: 1160, z: 155 }],
      },
    ],
  },
  {
    id: 'frost',
    name: '冰雪宫殿',
    subtitle: '女王沉睡的极寒王庭',
    theme: 'frost',
    recommend: '推荐等级 20+',
    lootNote: '特色掉落：时滞神话 · 史诗防具套 · 无限·虚空 · 冰晶核心',
    unlockLevel: 14,
    desc: '极寒王庭的守卫更耐打，精英带随机强化词缀，女王残血会召唤援军并释放扇形冰弹。产出冰晶核心，时滞神话与无限·虚空在此掉落。',
    difficulties: [
      { id: 'hard', name: '困难', hp: 1.7, atk: 1.38, luck: 1 },
      { id: 'abyss', name: '深渊', hp: 2.0, atk: 1.5, luck: 2 },
    ],
    rooms: [{ name: '冰封回廊', spawns: [{ id: 'frost_spear', x: 700, z: 120 }] }],
  },
  {
    id: 'ember',
    name: '熔火洞窟',
    subtitle: '炎魔盘踞的地心熔炉',
    theme: 'ember',
    recommend: '推荐等级 24+',
    lootNote: '特色掉落：星陨/血怒神话 · 史诗防具套 · 无限·虚空 · 熔火精华',
    unlockLevel: 18,
    desc: '地心熔炉的怪物血厚攻高，自爆与喷火混搭，炎魔狂暴后弹幕与召唤齐出。产出熔火精华，星陨/血怒神话与无限·虚空在此掉落。',
    difficulties: [
      { id: 'hard', name: '困难', hp: 1.85, atk: 1.45, luck: 1 },
      { id: 'abyss', name: '深渊', hp: 2.2, atk: 1.58, luck: 2 },
    ],
    rooms: [{ name: '熔岩甬道', spawns: [{ id: 'ember_imp', x: 700, z: 120 }] }],
  },
  {
    id: 'anton',
    name: '安图恩攻坚战',
    subtitle: '第七使徒·火焰吞噬者（单人团本）',
    theme: 'anton',
    recommend: '推荐等级 28+ · 满配毕业装',
    lootNote: '特色掉落：荒古遗尘武器 · 贪食套装 · 魔能石（兑换毕业装）',
    unlockLevel: 25,
    desc: '按原版攻略单人化七个机制房：黑雾打碎三颗属性球留一颗给吞噬魔吃、震颤背对闪光躲血球、擎天打碎光阵封印水晶破克瑞夫、能量拆柱削厄伽勒并引他撞墙、孵化引熔岩虫撞龟壳、火山玛特伽打字金土血风、最后击碎心脏。精英伤害极高，必须走机制。每局 3 枚复活币，掉落最顶级的安图恩装备。',
    difficulties: [
      { id: 'hard', name: '攻坚', hp: 2.6, atk: 1.75, luck: 2 },
      { id: 'abyss', name: '灭杀', hp: 3.1, atk: 1.95, luck: 2 },
    ],
    rooms: [{ name: '黑雾之源', spawns: [{ id: 'anton_devour', x: 1100, z: 150 }] }],
  },
]

export function getDungeon(id: string): DungeonDef {
  return DUNGEONS.find((d) => d.id === id) ?? DUNGEONS[0]
}
