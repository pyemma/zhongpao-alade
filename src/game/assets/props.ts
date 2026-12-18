import { rect, sprite, type SpriteSink } from './pixel'

function r(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  rect(ctx, x, y, w, h, color)
}

/** Original pixel props for the heavy weapons. Anchors sit on the nose, breech, or muzzle. */
export function registerProps(sink: SpriteSink): void {
  sink.register(
    'prop.shell',
    sprite(48, 18, 10, 9, (ctx) => {
      r(ctx, 6, 3, 10, 3, '#6a727c')
      r(ctx, 6, 12, 10, 3, '#6a727c')
      r(ctx, 8, 4, 8, 2, '#c5ced8')
      r(ctx, 8, 12, 8, 2, '#3e454e')
      r(ctx, 12, 5, 22, 8, '#8e98a4')
      r(ctx, 14, 5, 16, 2, '#e8eef4')
      r(ctx, 14, 11, 16, 2, '#4c545e')
      r(ctx, 22, 4, 4, 10, '#e2a43a')
      r(ctx, 23, 5, 2, 8, '#fff0c0')
      r(ctx, 34, 6, 8, 6, '#d23a32')
      r(ctx, 40, 7, 5, 4, '#ffd0b0')
      r(ctx, 44, 8, 3, 2, '#fff6ea')
      r(ctx, 2, 7, 8, 4, '#2c323a')
    }),
  )

  sink.register(
    'prop.cannon',
    sprite(44, 22, 6, 12, (ctx) => {
      r(ctx, 0, 6, 14, 12, '#3a4048')
      r(ctx, 2, 7, 10, 3, '#8a929c')
      r(ctx, 12, 4, 22, 14, '#5a626c')
      r(ctx, 14, 5, 18, 3, '#d5dde6')
      r(ctx, 14, 14, 18, 3, '#2a3038')
      r(ctx, 30, 3, 8, 16, '#c9842a')
      r(ctx, 32, 5, 4, 4, '#ffe7a0')
      r(ctx, 36, 7, 8, 8, '#1c2026')
      r(ctx, 38, 9, 4, 4, '#ffb43a')
    }),
  )

  sink.register(
    'prop.missile',
    sprite(36, 88, 18, 80, (ctx) => {
      r(ctx, 14, 0, 8, 6, '#fff6ea')
      r(ctx, 12, 4, 12, 6, '#ffe14a')
      r(ctx, 10, 8, 16, 6, '#ff7a22')
      r(ctx, 8, 12, 6, 10, '#d8dee6')
      r(ctx, 22, 12, 6, 10, '#d8dee6')
      r(ctx, 6, 16, 6, 4, '#8a929c')
      r(ctx, 24, 16, 6, 4, '#8a929c')
      r(ctx, 12, 18, 12, 8, '#2a3238')
      r(ctx, 10, 26, 16, 4, '#14181c')
      r(ctx, 10, 30, 16, 4, '#ffe14a')
      r(ctx, 10, 34, 16, 4, '#14181c')
      r(ctx, 10, 38, 16, 4, '#ffe14a')
      r(ctx, 8, 42, 20, 22, '#3f8f4a')
      r(ctx, 10, 44, 4, 18, '#1d4a28')
      r(ctx, 16, 44, 4, 18, '#e8fff0')
      r(ctx, 22, 44, 4, 18, '#1d4a28')
      r(ctx, 9, 48, 18, 2, '#d8dee6')
      r(ctx, 9, 56, 18, 2, '#d8dee6')
      r(ctx, 12, 64, 12, 8, '#e8fff0')
      r(ctx, 14, 72, 8, 8, '#f4fff8')
      r(ctx, 16, 80, 4, 6, '#ffffff')
    }),
  )

  sink.register(
    'prop.extruder',
    sprite(84, 40, 8, 22, (ctx) => {
      r(ctx, 4, 4, 52, 4, '#6a727c')
      r(ctx, 4, 32, 52, 4, '#6a727c')
      r(ctx, 6, 6, 48, 2, '#d5dde6')
      r(ctx, 6, 32, 48, 2, '#2e343c')
      r(ctx, 0, 10, 18, 20, '#3a424c')
      r(ctx, 2, 12, 12, 4, '#9aa4b0')
      r(ctx, 16, 8, 36, 24, '#4c5662')
      r(ctx, 18, 10, 32, 4, '#c5ced8')
      r(ctx, 18, 26, 32, 4, '#2a3038')
      r(ctx, 28, 14, 14, 12, '#12343c')
      r(ctx, 31, 16, 8, 8, '#7ef0ff')
      r(ctx, 33, 18, 4, 4, '#fff6ea')
      r(ctx, 50, 12, 8, 16, '#c9842a')
      r(ctx, 56, 10, 22, 20, '#5a646e')
      r(ctx, 58, 12, 16, 3, '#e8eef4')
      r(ctx, 58, 25, 16, 3, '#24282e')
      r(ctx, 74, 14, 8, 12, '#1c2026')
      r(ctx, 76, 17, 4, 6, '#ffb43a')
      r(ctx, 20, 2, 4, 8, '#8a929c')
      r(ctx, 44, 2, 4, 8, '#8a929c')
      r(ctx, 20, 30, 4, 8, '#8a929c')
      r(ctx, 44, 30, 4, 8, '#8a929c')
    }),
  )
}
