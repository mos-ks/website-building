import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useCallback, useRef, useState, type RefObject } from 'react'

gsap.registerPlugin(useGSAP)

/** Where a scene is: `still` shows its finished frame and never moved (reduced motion, or no script yet). */
export type SceneState = 'still' | 'playing' | 'done'

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/**
 * A scene: a piece of the real product that plays once when it comes into view, and ends on the
 * frame the server rendered.
 *
 * The markup is prerendered in its finished state, so the page is complete without script, for a
 * crawler, and under reduced motion. With motion allowed, `build` rewinds the parts it animates
 * and adds their tweens to the paused timeline it is given; the scene plays when a third of it is
 * on screen, pauses while it is off screen, and can be played again. `html.motion` (set before
 * first paint, theme.js) hides the parts marked `data-scene-part` until the timeline holds
 * them, so the finished frame never flashes before the rewind (motion.css).
 */
export function useScene(
  root: RefObject<HTMLElement | null>,
  build: (timeline: gsap.core.Timeline) => void,
  /** What `build` reads besides the DOM (the language, say): the scene is rebuilt when one changes. */
  dependencies: unknown[] = [],
  /** What has to come into view for the scene to start, when that is not the scene itself. */
  watched?: RefObject<HTMLElement | null>,
): { state: SceneState; replay: () => void; clock: () => number | null } {
  const [state, setState] = useState<SceneState>('still')
  const timeline = useRef<gsap.core.Timeline | null>(null)

  useGSAP(
    () => {
      const el = root.current
      if (!el) return
      const media = gsap.matchMedia()
      media.add(`not ${REDUCED_MOTION}`, () => {
        const tl = gsap.timeline({
          paused: true,
          onStart: () => setState('playing'),
          onComplete: () => setState('done'),
        })
        build(tl)
        // Render the first frame without playing: through to the end and back, callbacks silent.
        tl.progress(1, true).progress(0, true)
        timeline.current = tl
        // The timeline holds the first frame now: show the parts.
        el.dataset.sceneState = 'held'
        let started = false
        const watch = new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1]
            if (!started) {
              if (entry.intersectionRatio >= 0.33) {
                started = true
                tl.play()
              }
            } else if (tl.progress() < 1) {
              tl.paused(!entry.isIntersecting)
            }
          },
          { threshold: [0, 0.33] },
        )
        watch.observe(watched?.current ?? el)
        return () => {
          watch.disconnect()
          timeline.current = null
          delete el.dataset.sceneState
          setState('still')
        }
      })
    },
    { scope: root, dependencies, revertOnUpdate: true },
  )

  const replay = useCallback(() => {
    setState('playing')
    timeline.current?.restart()
  }, [])

  /** Seconds into the scene, for what is drawn beside the timeline (a particle field); null while the scene is still. */
  const clock = useCallback(() => timeline.current?.time() ?? null, [])

  return { state, replay, clock }
}
