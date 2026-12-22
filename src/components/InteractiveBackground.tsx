interface InteractiveBackgroundProps {
  base: string;
}

/**
 * Static ambient backdrop that gives Apple Liquid Glass cards subtle indigo
 * and mint light pools to refract with zero canvas or requestAnimationFrame overhead.
 */
export default function InteractiveBackground(_props: InteractiveBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="rp-ambient-mesh fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      <div
        className="absolute -top-36 left-[8%] w-[36rem] h-[24rem] rounded-full opacity-45 dark:opacity-35"
        style={{
          background:
            'radial-gradient(closest-side, rgba(99, 102, 241, 0.24), transparent)',
        }}
      />
      <div
        className="absolute top-[12%] right-[6%] w-[30rem] h-[22rem] rounded-full opacity-40 dark:opacity-30"
        style={{
          background:
            'radial-gradient(closest-side, rgba(5, 150, 105, 0.20), transparent)',
        }}
      />
      <div
        className="absolute bottom-[-8rem] left-[32%] w-[42rem] h-[26rem] rounded-full opacity-35 dark:opacity-25"
        style={{
          background:
            'radial-gradient(closest-side, rgba(129, 140, 248, 0.20), transparent)',
        }}
      />
    </div>
  );
}
