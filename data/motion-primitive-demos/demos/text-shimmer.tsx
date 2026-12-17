import { TextShimmer } from '@/components/core/text-shimmer';

export default function TextShimmerBasic() {
  return (
    <TextShimmer className='font-mono text-sm' duration={1}>
      Generating code...
    </TextShimmer>
  );
}
