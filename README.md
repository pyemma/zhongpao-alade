# 重炮阿拉德

纯前端、像素风的横版 2.5D 街机地下城。可玩职业有枪炮师（大枪）、圣职（圣骑）和狂战士。没有后端，存档在浏览器 `localStorage`。

## 游玩

```bash
npm install
npm run dev
```

浏览器打开终端里给出的本地地址。先点一下画面，让浏览器允许播放音效。

1. 城镇里可以看属性、换装备、读技能、强化和洗练。
2. 打开「选择地下城」。`格兰之森·废墟` 有普通 / 困难，`天界机械工厂·深渊` 是另一套四房间关卡。
3. 清完一间房，右侧传送门会亮起，走进去进入下一间。首领倒下后翻开通关卡。

### 操作

| 操作 | 方向键模式 | WASD 模式 |
| --- | --- | --- |
| 移动 | 方向键 | W A S D |
| 冲刺 | 双击左 / 右 | 双击 A / D |
| 普攻连射 | X | X |
| 跳跃 | C | C |
| 膝撞浮空 | Z | Z |
| 格林机枪 | A | 1 |
| 蓄电激光炮 | 按住 S | 按住 2 |
| 反坦克炮 | D | 3 |
| 聚焦喷火器 | F | F |
| 量子爆弹 | Q | Q |
| 压缩量子炮 | 按住 W | 按住 R |
| 卫星射线 | E | E |
| 潜能爆发 | 空格 | 空格 |
| 拾取 | G | G |
| 暂停 | Esc | Esc |

城镇设置里可以切换 WASD、自动拾取、音量和屏幕震动。跳跃能躲开地面红圈，上下移动能躲开弹道。

## 开发

```bash
npm run build
npm run preview
```

`npm run build` 会先做 TypeScript 检查，再打包到 `dist/`。

调试：地址加上 `?debug=1`，关卡里按 `P` 清掉当前房间。`?boot=forest` 或 `?boot=factory` 会直接进关。`?tab=dungeon` 打开地下城分页。

枪炮师新版动作帧在 `public/assets/player-v2/`：统一 `160×160` 点阵帧、共享脚底锚点，包含待机、跑动、冲刺、跳跃、下落、开火、蓄力、膝撞、受击、倒地，以及供重武器叠加的无武器瞄准/蓄力身体。配套重武器在 `public/assets/weapons-v2/`，统一 `128×80` 画布。怪物新版动作帧在 `public/assets/enemies-v2/`：8 种基础怪物统一 `192×160` 点阵帧、共享脚底锚点，每种包含移动、攻击前摇、攻击、受击和倒地；变体怪复用基础动作并做配色区分。圣职新版动作帧在 `public/assets/priest-v2/`：统一 `192×160` 点阵帧、共享脚底锚点，包含待机、跑动、冲刺、跳跃、下落、祝福、施法、普攻、重击、受击、倒地和胜利。狂战士动作帧在 `public/assets/berserker-v2/、暴走双刀形态 public/assets/berserker-dual/ 与血气技能特效 public/assets/vfx-blood/`：统一 `224×176` 点阵帧、共享脚底锚点，包含待机、跑动、冲刺、跳跃、下落、暴走、鬼手施法、血气连斩、崩山击、受击、倒地和胜利；其余旧素材仍放在 `public/assets/`，出处写在 `public/assets/CREDITS.txt`。新版技能特效图在 `public/assets/vfx-v2/`，34 个枪炮师/圣职/狂战士技能图标在 `public/assets/icons-v2/`，反坦克炮弹、量子导弹和微型导弹动画在 `public/assets/projectiles-v2/`，均为统一 16-bit 街机像素风格；图还没载入时，技能仍用程序绘制的光效和旧图标。换单张图可以走 `src/game/assets/AssetRegistry.ts` 的 `loadSprite`。

职业和技能数据集中在 `src/game/data/classes.ts`、`src/game/data/skills.ts`。枪炮师、圣职和狂战士可以进关；元素师只注册了资料，还不能进关。狂战士保留血气唤醒、暴走、嗜血、崩山击、十字斩、嗜魂之手、怒气爆发、血气之刃、狂暴之力、死亡抗拒和崩山裂地斩等核心技能。

## 素材管线

生成素材进游戏前先过 [pixelwright](https://github.com/m4bwav/pixelwright)（MIT，本地克隆，不随仓库分发）做像素网格吸附、抠图去溢色、色板锁定和描边清理：

```bash
git clone https://github.com/m4bwav/pixelwright ~/workspace/projects/pixelwright
# 生图 sheet 单格（品红底，768→192）
python3 tools/pixelize.py <cell.png> <out.png> --scale 4
# PixelLab 等原生像素图
python3 tools/pixelize.py <sprite.png> <out.png> --key none
```

输出旁会生成 `.gpl` 色板文件，后续素材用 `--palette <file.gpl>` 锁定同一套颜色。
