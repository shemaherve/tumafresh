import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { faFloppyDisk } from '@fortawesome/free-regular-svg-icons'
import { Button, Field, Icon } from '@/components/common/Shared'
import { useShop } from '@/stores/shop'
import { toast } from 'sonner'
import { profilePhone } from './Forms'

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name.').max(60),
  lastName: z.string().trim().max(60),
  phone: profilePhone,
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')),
  emergencyName: z.string().trim().max(100),
  relationship: z.string().trim().max(50),
  emergencyPhone: profilePhone.or(z.literal('')),
})

export default function ProfileForm({ customer }) {
  const state = useShop()
  const parts = customer.name.trim().split(/\s+/)
  const surname = parts.length > 1 ? parts.pop() : ''
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: customer.firstName ?? parts.join(' '),
      lastName: customer.lastName ?? surname,
      phone: customer.phone,
      email: customer.email,
      emergencyName: customer.emergencyName || '',
      relationship: customer.relationship || '',
      emergencyPhone: customer.emergencyPhone || '',
    },
  })
  function save(values) {
    const { firstName, lastName } = values
    const email = values.email.toLowerCase()
    if (!email && customer.email)
      return setError('email', { message: 'Enter your email address.' }, { shouldFocus: true })
    if (
      email &&
      [...state.users, ...state.customers].some(
        (u) => u.id !== customer.id && u.email.toLowerCase() === email,
      )
    ) {
      return setError('email', { message: 'This email is already in use.' }, { shouldFocus: true })
    }
    const name = [firstName, lastName].filter(Boolean).join(' ')
    const username = customer.username || customer.email.split('@')[0]
    state.save('customers', { ...customer, ...values, name, username })
    reset(values)
    toast.success('Profile changes saved')
  }

  function field(name, label, type = 'text', autoComplete = 'off') {
    return (
      <Field
        label={label}
        type={type}
        autoComplete={autoComplete}
        error={errors[name]?.message}
        aria-invalid={!!errors[name]}
        {...register(name)}
      />
    )
  }
  return (
    <form noValidate onSubmit={handleSubmit(save)} className="profile-form">
      <section className="panel">
        <h2>Personal information</h2>
        <div className="profile-fields">
          {field('firstName', 'First name', 'text', 'given-name')}
          {field('lastName', 'Last name', 'text', 'family-name')}
          {field('phone', 'Phone number', 'tel', 'tel')}
          {field('email', 'Email address', 'email', 'email')}
        </div>
      </section>
      <section className="panel">
        <h2>
          Emergency contact <span>Optional</span>
        </h2>
        <div className="profile-fields emergency-fields">
          {field('emergencyName', 'Contact name')}
          {field('relationship', 'Relationship')}
          {field('emergencyPhone', 'Contact phone', 'tel')}
        </div>
      </section>
      <div className="flex justify-end gap-3">
        {isDirty && (
          <Button variant="outline" type="button" onClick={() => reset()}>
            Cancel
          </Button>
        )}
        <Button type="submit">
          <Icon icon={faFloppyDisk} />
          Save changes
        </Button>
      </div>
    </form>
  )
}
