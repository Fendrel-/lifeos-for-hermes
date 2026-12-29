import React,{lazy,Suspense} from 'react'
export default function dynamic(loader,options={}){
  const Component=lazy(async()=>{
    const m=await loader()
    return {default:m.default||m}
  })
  const Fallback=options.loading||(()=>null)
  return function Dynamic(props){return <Suspense fallback={<Fallback/>}><Component {...props}/></Suspense>}
}
