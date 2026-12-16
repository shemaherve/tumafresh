import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Dialog } from 'radix-ui'
import { faArrowLeft, faArrowRight, faEnvelope, faXmark } from '@fortawesome/free-solid-svg-icons'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button, Icon, Logo } from '@/components/common/Shared'
import { AuthField, SignUpDetails } from '@/components/customer/AuthFields'
import { useProfilePhoto } from '@/hooks/useProfilePhoto'
import { contact, required, profilePhone } from '@/components/customer/Forms'
import { findDemoUser, login } from '@/services/authService'
import { useShop } from '@/stores/shop'
import { id } from '@/utils/format'
import '@/styles/auth.css'

const signIn = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
})
const details = z.object({
  name: required,
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3–32 letters, numbers, dots, hyphens or underscores.'),
  phone: profilePhone,
  country: required,
})
const signUp = details
  .extend({
    password: z.string().min(8, 'Use at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })
const reset = contact.pick({ email: true })

function AuthForm({ mode }) {
  const state = useShop()
  const navigate = useNavigate()
  const location = useLocation()
  const signup = mode === 'register'
  const forgot = mode === 'forgot'
  const picture = useProfilePhoto()
  const [step, setStep] = useState(1)
  const schema = forgot ? reset : !signup ? signIn : step === 1 ? details : signUp
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { country: 'Rwanda' } })
  const title = forgot
    ? 'Reset password'
    : !signup
      ? 'Sign in'
      : step === 1
        ? 'Create account'
        : 'Set your password'
  const subtitle = forgot
    ? 'Enter the email linked to your demo account.'
    : !signup
      ? 'Welcome back to TumaFresh.'
      : step === 1
        ? 'Tell us a little about yourself.'
        : 'Use at least 8 characters and confirm your password.'
  const heading = useRef(null)
  const { setFocus } = form
  useEffect(() => {
    heading.current.closest('[role="dialog"]').scrollTop = 0
    setFocus(forgot ? 'email' : !signup ? 'username' : step === 1 ? 'name' : 'password')
  }, [step, signup, forgot, setFocus])

  function submit(values) {
    if (forgot) {
      toast.success('Simulated reset complete. Use Fresh123 to sign in. No email was sent.')
      navigate('/login', { replace: true, state: location.state })
      return
    }
    let user
    if (signup) {
      if (findDemoUser(state, values.username)) {
        setStep(1)
        form.setError('username', { message: 'This username is already in use.' })
        return
      }
      if (step === 1) {
        setStep(2)
        return
      }
      // Keep just the demo profile in browser storage, excluding both password fields.
      const { name, username, phone, country } = values
      user = {
        id: id('CU'),
        name,
        username,
        phone,
        country,
        photo: picture.photo,
        email: '',
        addresses: [],
      }
      state.save('customers', user)
    } else {
      try {
        user = login(state, values.username, values.password)
      } catch (error) {
        form.setError('password', { message: error.message })
        return
      }
    }
    const saved = state.wishes
    state.patch({
      session: user.id,
      wishes: {
        ...saved,
        [user.id]: [...new Set([...(saved[user.id] || []), ...(saved.guest || [])])],
        guest: [],
      },
    })
    navigate(user.role ? '/admin' : location.state?.from || '/account', { replace: true })
  }

  const switchTo = (path, label) => (
    <Link replace state={location.state} className="more" to={path}>
      {label}
    </Link>
  )
  return (
    <div className="auth-body">
      {signup && (
        <div className="auth-progress">
          <span>Step {step} of 2</span>
          <span>{step === 1 ? 'Personal details' : 'Password'}</span>
          <div />
          <div className={step === 2 ? 'complete' : ''} />
        </div>
      )}
      <Dialog.Title ref={heading} className="auth-title">
        {title}
      </Dialog.Title>
      <Dialog.Description className="mb-6 mt-2 text-sm">{subtitle}</Dialog.Description>
      <FormProvider {...form}>
        <form noValidate className="stack" onSubmit={form.handleSubmit(submit)}>
          {forgot ? (
            <AuthField
              name="email"
              label="Email"
              icon={faEnvelope}
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
            />
          ) : signup ? (
            <>
              <div className={step === 1 ? 'stack' : 'hidden'}>
                <SignUpDetails picture={picture} />
              </div>
              {step === 2 && (
                <>
                  <AuthField
                    name="password"
                    type="password"
                    label="Password"
                    autoComplete="new-password"
                    placeholder="Create a password"
                  />
                  <AuthField
                    name="confirmPassword"
                    type="password"
                    label="Confirm password"
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                  />
                  <p className="text-sm">
                    Demo only. Use a sample password. It will not be saved. For later sign-ins, use{' '}
                    <b>Fresh123</b>.
                  </p>
                </>
              )}
            </>
          ) : (
            <>
              <AuthField
                name="username"
                label="Username"
                autoComplete="username"
                placeholder="Enter your username"
              />
              <AuthField
                name="password"
                type="password"
                label="Password"
                autoComplete="current-password"
                placeholder="Enter your password"
              />
              <div className="self-end">{switchTo('/forgot-password', 'Forgot password?')}</div>
            </>
          )}
          <div className="flex gap-3 mt-1">
            {signup && step === 2 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.resetField('password')
                  form.resetField('confirmPassword')
                  setStep(1)
                }}
              >
                <Icon icon={faArrowLeft} />
                Back
              </Button>
            )}
            <Button className="grow h-12 text-[15px]" type="submit" disabled={picture.busy}>
              {signup && step === 1 ? 'Continue' : signup ? 'Create account' : title}{' '}
              <Icon icon={faArrowRight} />
            </Button>
          </div>
        </form>
      </FormProvider>
      <div className="text-center mt-6 text-sm text-dim">
        {forgot ? (
          switchTo('/login', 'Back to sign in')
        ) : signup ? (
          <>Already have an account? {switchTo('/login', 'Sign in')}</>
        ) : (
          <>New to TumaFresh? {switchTo('/register', 'Sign up')}</>
        )}
      </div>
      {!signup && !forgot && (
        <div className="demo-note">
          <b>Demo accounts</b>
          <p>
            Use <b>customer</b> or <b>admin</b> with password <b>Fresh123</b>.
          </p>
        </div>
      )}
    </div>
  )
}

export default function AuthLayout({ mode }) {
  const navigate = useNavigate()
  const location = useLocation()
  function close() {
    if (location.state?.background) navigate(-1)
    else navigate('/', { replace: true })
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/35" />
        <Dialog.Content
          className="auth-drawer"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            document.querySelector('.profile-trigger')?.focus({ preventScroll: true })
          }}
        >
          <div className="auth-top between">
            <Logo />
            <Dialog.Close aria-label="Close" className="size-10 rounded-md text-xl hover:bg-muted">
              <Icon icon={faXmark} />
            </Dialog.Close>
          </div>
          <AuthForm key={mode} mode={mode} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
