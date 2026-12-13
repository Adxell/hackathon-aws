import { useFormStatus } from 'react-dom'
import { Button, type ButtonProps } from '@/components/ui/button'

/** Submit button that disables itself and swaps its label while the parent form action runs. */
export const SubmitButton = ({ pendingLabel, children, ...props }: ButtonProps & { pendingLabel: string }) => {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" disabled={pending} aria-disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  )
}
