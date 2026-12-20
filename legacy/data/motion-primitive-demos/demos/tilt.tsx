import { art } from "./art";
import { Tilt } from '@/components/core/tilt';

export default function TiltCard1() {
  return (
    <Tilt rotationFactor={8} isRevese>
      <div
        style={{
          borderRadius: '12px',
        }}
        className='flex max-w-[270px] flex-col overflow-hidden border border-zinc-950/10 bg-white dark:border-zinc-50/10 dark:bg-zinc-900'
      >
        <img
          src={art("#2c5d8d")}
          alt="Original geometric landscape"
          className='h-28 w-full object-cover'
        />
        <div className='p-2'>
          <h1 className='font-mono leading-snug text-zinc-950 dark:text-zinc-50'>
            Night Walk
          </h1>
          <p className='text-zinc-700 dark:text-zinc-400'>Original study</p>
        </div>
      </div>
    </Tilt>
  );
}
