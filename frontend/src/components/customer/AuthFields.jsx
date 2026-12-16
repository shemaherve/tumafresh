import { useRef, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { faCamera, faEnvelope, faGlobe, faLock, faPhone } from '@fortawesome/free-solid-svg-icons'
import { faEye, faEyeSlash, faUser } from '@fortawesome/free-regular-svg-icons'
import { Icon, Input, Select } from '@/components/common/Shared'

const regions = new Intl.DisplayNames(['en'], { type: 'region' })
const countryCodes = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ ' +
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ')
const countries = countryCodes.map((code) => regions.of(code)).sort((a, b) => a.localeCompare(b))

export function AuthField({ name, label, placeholder, type = 'text', autoComplete, icon = faUser }) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const [visible, setVisible] = useState(false)
  const password = type === 'password'
  const error = errors[name]?.message
  const props = {
    ...register(name),
    id: 'auth-' + name,
    autoComplete,
    'aria-invalid': !!error,
    'aria-describedby': error ? name + '-error' : undefined,
  }
  return (
    <div className="auth-field">
      <label htmlFor={props.id}>{label}</label>
      <div className="auth-control">
        <Icon icon={password ? faLock : icon} />
        {name === 'country' ? (
          <Select {...props} options={countries} />
        ) : (
          <Input {...props} type={visible ? 'text' : type} placeholder={placeholder} />
        )}
        {password && (
          <button
            type="button"
            aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            onClick={() => setVisible(!visible)}
          >
            <Icon icon={visible ? faEyeSlash : faEye} />
          </button>
        )}
      </div>
      {error && (
        <small role="alert" id={name + '-error'}>
          {error}
        </small>
      )}
    </div>
  )
}

function ProfilePicture({ picture }) {
  const { photo, busy, error, upload, remove } = picture
  const fileInput = useRef(null)
  return (
    <div className="auth-field">
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="picture-preview"
          disabled={busy}
          aria-label="Choose profile picture"
          onClick={() => fileInput.current.click()}
        >
          {photo ? <img src={photo} alt="Profile preview" /> : <Icon icon={faCamera} />}
        </button>
        <div>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={upload}
            disabled={busy}
            aria-label="Profile picture"
          />
          <div className="flex gap-3">
            <button
              type="button"
              className="more"
              disabled={busy}
              onClick={() => fileInput.current.click()}
            >
              {photo ? 'Change picture' : 'Upload picture'}
            </button>
            {photo && (
              <button type="button" className="text-sm text-dim" disabled={busy} onClick={remove}>
                Remove
              </button>
            )}
          </div>
          <p className="text-xs mt-1">
            JPG, PNG or WebP up to 8 MB.
            <br />
            Stored securely with your profile.
          </p>
        </div>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  )
}

export function SignUpDetails({ picture }) {
  return (
    <>
      <ProfilePicture picture={picture} />
      <AuthField name="name" label="Full name" placeholder="Enter your full name" autoComplete="name" />
      <AuthField
        name="username"
        label="Username"
        placeholder="Choose a username"
        autoComplete="username"
      />
      <AuthField
        name="email"
        label="Email (optional)"
        type="email"
        icon={faEnvelope}
        placeholder="Enter your email"
        autoComplete="email"
      />
      <AuthField
        name="phone"
        label="Phone number"
        type="tel"
        icon={faPhone}
        placeholder="0788 000 000"
        autoComplete="tel"
      />
      <AuthField name="country" label="Country" icon={faGlobe} autoComplete="country-name" />
    </>
  )
}
