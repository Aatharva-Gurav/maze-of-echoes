// CSS / native-button adaptation of shadcn/ui New York Button (MIT)
// and Dillion Verma's 21st.dev Shimmer Button (magicui.design/r/shimmer-button.json).
export function Button({className='',variant='default',size='default',...props}){
  return <button data-slot="button" data-variant={variant} data-size={size}
    className={['echo-btn','echo-'+variant,'echo-'+size,className].join(' ')} {...props}/>
}
export function ShimmerButton({shimmerColor='#ffefbd',shimmerSize='1px',shimmerDuration='5s',
    background='linear-gradient(110deg,#593411,#965725 48%,#492609)',children,style,...props}){
  return <Button variant="shimmer" style={{'--spread':'90deg','--shimmer-color':shimmerColor,
    '--speed':shimmerDuration,'--cut':shimmerSize,'--bg':background,...style}} {...props}>
    <span className="spark" aria-hidden="true"/><span className="backdrop" aria-hidden="true"/>
    {children}
  </Button>
}
