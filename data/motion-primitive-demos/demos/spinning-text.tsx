import { SpinningText } from '@/components/core/spinning-text';

export default function SpinningTextBasic() {
  return (
    <SpinningText
      radius={4.25}
      fontSize={1.05}
      className='font-medium leading-none'
    >
      {`pre-order • pre-order • pre-order • `}
    </SpinningText>
  );
}
