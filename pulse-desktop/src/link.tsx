import React from 'react'
import {go} from './navigation'
export default React.forwardRef<HTMLAnchorElement,any>(function Link({href,prefetch,scroll,replace,onClick,...rest},ref) {
  const target=typeof href==='string'?href:href.pathname+(href.query?'?'+new URLSearchParams(href.query):'')+(href.hash||'')
  return <a ref={ref} {...rest} href={target} onClick={event=>{
    onClick?.(event)
    if(!event.defaultPrevented){event.preventDefault();go(target,replace)}
  }}/>
})
