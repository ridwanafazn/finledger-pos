import { BrandLogo } from "./brand-mark";

/**
 * Runs before the first paint. The splash plays once per tab, never for people
 * who ask for less motion, and any tap or key ends it. Without this script the
 * overlay simply stays hidden.
 */
const START = `try{
if(!sessionStorage.getItem("finledger.splash")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
sessionStorage.setItem("finledger.splash","1");
var r=document.documentElement,end=function(){r.removeAttribute("data-splash");removeEventListener("click",end,true);removeEventListener("keydown",end,true)};
r.setAttribute("data-splash","");
addEventListener("click",end,true);addEventListener("keydown",end,true);
setTimeout(end,3000)}
}catch(e){}`;

export function SplashScript() {
  return <script dangerouslySetInnerHTML={{ __html: START }} />;
}

/** The basket slides in, its handle drops on, the tile opens, and the sheet lifts away. */
export function Splash() {
  return (
    <div aria-hidden="true" className="splash">
      <div className="splash-lockup flex items-center gap-4 sm:gap-6">
        <div className="relative size-24 sm:size-32">
          <BrandLogo
            bare
            className="splash-pieces size-full overflow-visible"
          />
          <BrandLogo className="splash-tile absolute inset-0 size-full" />
        </div>
        <span className="splash-word text-5xl font-extrabold leading-tight tracking-tight [font-stretch:85%] sm:text-7xl sm:leading-tight">
          Kiosq
        </span>
      </div>
    </div>
  );
}
