import { useFormContext, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Field, Select } from '@/components/common/Shared'
import { locationFields, locationOptions } from '@/services/locations'
import { required } from './Forms'

const labels = {
  province: 'Province',
  district: 'District',
  sector: 'Sector',
  cell: 'Cell',
  village: 'Village',
}

export const address = z
  .object({
    province: z.string(),
    district: z.string(),
    sector: z.string(),
    cell: z.string().optional(),
    village: z.string().optional(),
    address: required,
  })
  .superRefine((values, ctx) => {
    const options = locationOptions(values)
    for (const key of locationFields) {
      if (!values[key] && (key === 'cell' || key === 'village')) continue
      if (!options[key].includes(values[key])) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Choose a valid ' + key + '.' })
        break
      }
    }
  })

export default function AddressFields() {
  const {
    register,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext()
  const values = useWatch()
  const options = locationOptions(values)

  return (
    <>
      {locationFields.map((key, index) => {
        const optional = key === 'cell' || key === 'village'
        return (
          <Field
            key={key}
            label={labels[key] + (optional ? ' (optional)' : '')}
            error={errors[key]?.message}
          >
            <Select
              {...register(key, {
                onChange: () => {
                  const children = locationFields.slice(index + 1)
                  for (const child of children) setValue(child, '', { shouldDirty: true })
                  clearErrors([key, ...children])
                },
              })}
              value={values[key] ?? ''}
              options={options[key]}
              placeholder={'Select ' + key}
              disabled={!options[key].length}
              required={!optional}
              aria-invalid={!!errors[key]}
            />
          </Field>
        )
      })}
      <Field
        label="Delivery address"
        placeholder="Street, house number or landmark"
        error={errors.address?.message}
        {...register('address')}
      />
    </>
  )
}
