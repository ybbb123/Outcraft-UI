import { art } from "./art";
import { AnimatedGroup } from '@/components/core/animated-group';

export default function AnimatedGroupPreset() {
  return (
    <AnimatedGroup
      className='grid grid-cols-2 gap-4 p-2'
      preset='scale'
    >
      <img
        src={art("#2c5d8d")}
        alt="Original geometric landscape"
        className='h-auto w-full rounded-[4px]'
      />
      <img
        src={art("#6438ad")}
        alt="Original geometric landscape"
        className='h-auto w-full rounded-[4px]'
      />
      <img
        src={art("#1b6c59")}
        alt="Original geometric landscape"
        className='h-auto w-full rounded-[4px]'
      />
      <img
        src={art("#914e35")}
        alt="Original geometric landscape"
        className='h-auto w-full rounded-[4px]'
      />
    </AnimatedGroup>
  );
}
