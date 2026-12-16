import { z } from 'zod'
import { useFormContext } from 'react-hook-form'
import { Field } from '@/components/common/Shared'
export const required = z.string().trim().min(2, 'Enter at least two characters.')
export const profilePhone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[ ()-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, 'Enter a valid phone number.'))
export const contact = z.object({
  name: required,
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?250|0)7\d{8}$/, 'Use 07XXXXXXXX or +2507XXXXXXXX.'),
})
export function Fields({ schema }) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const labels = {
    name: 'Full name',
    email: 'Email',
    phone: 'Phone number',
    password: 'Demo password',
  }
  return Object.keys(schema.shape).map((name) => (
    <Field
      key={name}
      label={labels[name]}
      error={errors[name]?.message}
      type={['email', 'password'].includes(name) ? name : name === 'phone' ? 'tel' : 'text'}
      {...register(name)}
    />
  ))
}
