import { motion, useReducedMotion, useSpring } from "framer-motion";
import { Wifi, TrendingUp } from "lucide-react";

function Chip() {
  return (
    <svg className="chip" viewBox="0 0 54 42" fill="none" aria-hidden="true">
      <defs><linearGradient id="gold" x2="1" y2="1">
        <stop stopColor="#a57e47"/><stop offset=".36" stopColor="#fff4c5"/>
        <stop offset=".68" stopColor="#cfae73"/><stop offset="1" stopColor="#ffe7a4"/>
      </linearGradient></defs>
      <rect x=".5" y=".5" width="53" height="41" rx="8" fill="url(#gold)" stroke="#fff4ce"/>
      <path d="M1 12H15L23 5V0M1 21H14M1 30H15L23 37V42M53 12H39L31 5V0M53 21H40M53 30H39L31 37V42M15 12Q12 21 15 30M39 12Q42 21 39 30M23 5H31M23 37H31" stroke="#86693b"/>
    </svg>
  );
}

export function Engraving() {
  return (
    <svg className="engraving" viewBox="0 0 400 250" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 56 }, (_, i) => (
        <path key={i} fill="none" stroke="currentColor" strokeWidth=".85"
          d={`M-20 ${250+i*2} C140 ${75+i*5}, 205 ${315-i*3.6}, 280 ${150-i*2.7} S405 ${94+i*3.25}, 436 ${-60+i*3.4}`} />
      ))}
    </svg>
  );
}

function Star({ className }: { className: string }) {
  return <svg className={className} viewBox="0 0 60 60" fill="currentColor"><path d="M30 0C33 21 39 27 60 30C39 33 33 39 30 60C27 39 21 33 0 30C21 27 27 21 30 0Z"/></svg>;
}

export function CardArt() {
  const reduced = useReducedMotion();
  const tilt = useSpring(0, { stiffness: 120, damping: 18 });
  const lift = useSpring(0, { stiffness: 120, damping: 18 });
  return (
    <div className="card-stage" aria-hidden="true" onPointerMove={event => {
      if (reduced || event.pointerType !== "mouse") return;
      const box = event.currentTarget.getBoundingClientRect();
      tilt.set(((event.clientX - box.left) / box.width - .5) * 17);
      lift.set(((event.clientY - box.top) / box.height - .5) * -14);
    }} onPointerLeave={() => { tilt.set(0); lift.set(0); }}>
      <div className="halo" />
      <Star className="star s1"/><Star className="star s2"/><Star className="star s3"/>
      <motion.div className="fan" style={{ rotateY: tilt, rotateX: lift }}>
        <motion.div className="plastic spare" initial={{ opacity: 0, rotate: -3, y: 32 }}
          animate={{ opacity: 1, rotate: 13, y: 0 }} transition={{ duration: .8, ease: "easeOut" }}>
          <Engraving/><Wifi className="contactless" />
        </motion.div>
        <motion.div className="plastic signature" initial={{ opacity: 0, rotate: 1, y: 38 }}
          animate={{ opacity: 1, rotate: -12, y: 0 }} transition={{ duration: .85, ease: "easeOut" }}>
          <Engraving/>
          <div className="imprint"><img src="/walletwins-icon.svg" alt=""/> WalletWins</div>
          <Wifi className="contactless"/><Chip/>
          <div className="number">••••　••••　••••　4829</div>
          <div className="cardholder">ALEX MORGAN</div>
          <div className="circles"/>
        </motion.div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: .38, duration: .55 }} className="receipt">
        <div className="receipt-label"><TrendingUp/> Rewards earned</div>
        <b>$248.60</b>
        <svg viewBox="0 0 110 48" className="spark">
          <defs><linearGradient id="fade" x2="0" y2="1"><stop stopColor="#66d299" stopOpacity=".45"/><stop offset="1" stopColor="#66d299" stopOpacity="0"/></linearGradient></defs>
          <path d="M2 40L16 31L26 34L41 20L55 26L70 14L82 18L105 3V48H2Z" fill="url(#fade)" />
          <motion.path initial={{pathLength: reduced ? 1 : 0}} animate={{pathLength:1}} transition={{delay:.8,duration:1.1}}
            d="M2 40L16 31L26 34L41 20L55 26L70 14L82 18L105 3" fill="none" stroke="#188353" strokeWidth="3" strokeLinejoin="round"/>
          <circle cx="105" cy="3" r="3.5" fill="#188353"/>
        </svg>
      </motion.div>
    </div>
  );
}
