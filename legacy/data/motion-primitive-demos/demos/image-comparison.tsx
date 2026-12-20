import { art } from "./art";
import {
  ImageComparison,
  ImageComparisonImage,
  ImageComparisonSlider,
} from '@/components/core/image-comparison';

export default function ImageComparisonBasic() {
  return (
    <ImageComparison className='h-32 w-full rounded-lg border border-zinc-200 dark:border-zinc-800'>
      <ImageComparisonImage
        src={art("#2c5d8d")}
        alt="Original geometric landscape"
        position='left'
      />
      <ImageComparisonImage
        src={art("#6438ad")}
        alt="Original geometric landscape"
        position='right'
      />
      <ImageComparisonSlider className='bg-white' />
    </ImageComparison>
  );
}
