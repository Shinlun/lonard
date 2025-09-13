import type { Input } from '../../primitives/input'
import { Eye, EyeOff } from 'lucide-react'
import React, { useState } from 'react'
import { ButtonInput } from './ButtonInput'

function InputPassword({ ...props }: React.ComponentProps<typeof Input>) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="relative">
      <ButtonInput
        type={showPassword ? 'text' : 'password'}
        buttonIcon={showPassword ? EyeOff : Eye}
        handleButtonClick={() => setShowPassword(!showPassword)}
        variant="ghost"
        {...props}
      />
    </div>
  )
}

export { InputPassword }
