import { Caret } from "./Caret";
export function DarkBar({ children }: { children?: React.ReactNode }) {
  return <div className="dark"><div className="dark-in"><a className="brand" href="/overview"><Caret /><span className="wm">the^delta</span><span className="app">SocEnt 360</span></a>{children}</div></div>;
}
