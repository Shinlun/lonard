import { GradientText } from '@lonestone/ui/components/primitives/gradient-text'
import { Outlet } from 'react-router'

export default function AuthLayout() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2 md:p-4">
      <div className="flex flex-col gap-4 ">
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-secondary/50 backdrop-blur-sm lg:flex rounded-xl items-center justify-center">
        <div className="flex flex-col gap-0 items-center justify-center">
          <GradientText text="lonard" className="text-8xl font-bold" />
          <div className="text-lg flex gap-0 items-center justify-between w-full px-1">
            <span>r</span>
            <span>e</span>
            <span>l</span>
            <span>o</span>
            <span>a</span>
            <span>d</span>
            <span>e</span>
            <span>d</span>
          </div>
        </div>
      </div>
    </div>
  )
}
