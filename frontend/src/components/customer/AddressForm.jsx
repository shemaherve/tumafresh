import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/common/Shared'
import AddressFields, { address } from './AddressFields'
import { addressDefaults } from '@/services/locations'

export default function AddressForm({ values, location, onSave }) {
  const form = useForm({
    resolver: zodResolver(address),
    defaultValues: addressDefaults(values, location),
  })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit((values) => onSave(values))} className="stack">
        <AddressFields />
        <Button disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </FormProvider>
  )
}
