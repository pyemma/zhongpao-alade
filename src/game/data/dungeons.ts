import type { DungeonDef } from '../types'

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'forest',
    name: '格兰之森·废墟',
    subtitle: '藤蔓吞没的旧哨站',
    theme: 'forest',
    recommend: '推荐等级 8+',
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
]

export function getDungeon(id: string): DungeonDef {
  return DUNGEONS.find((d) => d.id === id) ?? DUNGEONS[0]
}
