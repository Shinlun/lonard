import { Eye, EyeOff } from 'lucide-react'
import React, { useState } from 'react'
import { Button } from '../primitives/button'
import { Input } from '../primitives/input'

function InputPassword({ ...props }: React.ComponentProps<typeof Input>) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="relative">
      <Input type={showPassword ? 'text' : 'password'} {...props} />
      <Button className="absolute right-0 top-0 hover:bg-transparent focus-visible:border-0 focus-visible:ring-0" variant="ghost" size="icon" type="button" onClick={() => setShowPassword(!showPassword)}>
        {showPassword
          ? <EyeOff className="size-4 shrink-0 opacity-50" />
          : <Eye className="size-4 shrink-0 opacity-50" />}
      </Button>
    </div>
  )
}

export { InputPassword }
