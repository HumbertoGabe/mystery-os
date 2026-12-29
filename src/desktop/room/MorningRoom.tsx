/** From docs/design/sala-de-pericia/cenario/manha.svg, without the shelves. */
export function MorningRoom({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="wmanha" gradientUnits="userSpaceOnUse" cx="1000" cy="600" r="950">
          <stop offset="0" stopColor="#D5DCC9" />
          <stop offset="1" stopColor="#B4C2B0" />
        </radialGradient>
        <linearGradient id="smanha" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A9C2CC" />
          <stop offset=".85" stopColor="#EEE3CB" />
        </linearGradient>
        <linearGradient id="conemanha" x1=".4" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor="#FFD890" stopOpacity=".5" />
          <stop offset="1" stopColor="#FFD890" stopOpacity=".04" />
        </linearGradient>
        <radialGradient id="gmanha" gradientUnits="userSpaceOnUse" cx="1010" cy="620" r="480">
          <stop offset="0" stopColor="#FFC878" stopOpacity="0" />
          <stop offset="1" stopColor="#FFC878" stopOpacity="0" />
        </radialGradient>
        <clipPath id="cmanha">
          <rect x="560" y="64" width="600" height="470" />
        </clipPath>
      </defs>
      <rect width="1440" height="900" fill="url(#wmanha)" />
      <path d="M0 652h1440" stroke="#84604A" strokeWidth="7" opacity=".45" />
      <path d="M0 655h1440v245H0z" fill="#C3CFBC" opacity=".6" />
      <g clipPath="url(#cmanha)">
        <rect x="560" y="64" width="600" height="470" fill="url(#smanha)" />
        <circle cx="1010" cy="170" r="38" fill="#FFF4D6" opacity=".95" />
        <circle cx="1010" cy="170" r="70" fill="#FFF4D6" opacity=".3" />
        <path d="M560 210q60-26 120 0 50-16 96 8 34 4 40 22H560z" fill="#fff" opacity="0.5" />
        <path d="M900 260q50-24 100-2 60-18 160 10v18H900z" fill="#fff" opacity="0.4" />
        <path d="M560 360Q700 270 850 346T1160 300v240H560z" fill="#A8BDBB" />
        <path d="M560 410Q720 340 880 396T1160 362v180H560z" fill="#87A49A" />
        <rect x="808" y="448" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.94" />
        <rect x="687" y="482" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.55" />
        <rect x="947" y="440" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.56" />
        <rect x="843" y="427" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.71" />
        <rect x="958" y="411" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.97" />
        <rect x="943" y="441" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.76" />
        <rect x="785" y="454" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.84" />
        <rect x="878" y="478" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.86" />
        <rect x="959" y="423" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.80" />
        <rect x="773" y="433" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.81" />
        <rect x="1070" y="476" width="4" height="5" rx="1" fill="#F3EAD2" opacity="1.00" />
        <rect x="643" y="418" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.64" />
        <rect x="1102" y="474" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.77" />
        <rect x="837" y="413" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.53" />
        <rect x="887" y="409" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.79" />
        <rect x="672" y="452" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.70" />
        <rect x="1031" y="441" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.79" />
        <rect x="1034" y="431" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.65" />
        <rect x="1044" y="446" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.73" />
        <rect x="828" y="428" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.97" />
        <rect x="757" y="484" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.51" />
        <rect x="989" y="432" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.94" />
        <rect x="1038" y="437" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.76" />
        <rect x="987" y="482" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.94" />
        <rect x="1011" y="464" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.90" />
        <rect x="647" y="449" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.83" />
        <rect x="736" y="457" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.89" />
        <rect x="661" y="415" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.90" />
        <rect x="1133" y="473" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.95" />
        <rect x="1069" y="455" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.60" />
        <rect x="922" y="485" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.78" />
        <rect x="1013" y="436" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.53" />
        <rect x="849" y="452" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.94" />
        <rect x="604" y="465" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.76" />
        <rect x="945" y="430" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.69" />
        <rect x="653" y="410" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.72" />
        <rect x="787" y="428" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.81" />
        <rect x="1071" y="479" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.67" />
        <rect x="816" y="463" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.96" />
        <rect x="740" y="479" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.59" />
        <rect x="1101" y="449" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.63" />
        <rect x="809" y="459" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.93" />
        <rect x="863" y="411" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.74" />
        <rect x="889" y="466" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.54" />
        <rect x="901" y="417" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.75" />
        <rect x="998" y="446" width="4" height="5" rx="1" fill="#F3EAD2" opacity="0.70" />
        <path d="M600 534V418l17-20 17 20V534z" fill="#6A8B7C" />
        <rect x="613" y="428" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M640 534V430l13-20 13 20V534z" fill="#6A8B7C" />
        <rect x="649" y="440" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M706 534V412l20-20 20 20V534z" fill="#6A8B7C" />
        <rect x="722" y="422" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M790 534V426l15-20 15 20V534z" fill="#6A8B7C" />
        <rect x="801" y="436" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M828 534V416l18-20 18 20V534z" fill="#6A8B7C" />
        <rect x="842" y="426" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M930 534V424l20-20 20 20V534z" fill="#6A8B7C" />
        <rect x="946" y="434" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M985 534V414l15-20 15 20V534z" fill="#6A8B7C" />
        <rect x="996" y="424" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M1050 534V428l21-20 21 20V534z" fill="#6A8B7C" />
        <rect x="1067" y="438" width="7" height="9" rx="1" fill="#F3EAD2" />
        <path d="M1100 534V418l15-20 15 20V534z" fill="#6A8B7C" />
        <rect x="1111" y="428" width="7" height="9" rx="1" fill="#F3EAD2" />
      </g>
      <path
        d="M560 64h600v470h-600z"
        fill="none"
        stroke="#A87B5C"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M860 64v470M560 229h600"
        fill="none"
        stroke="#A87B5C"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M570 525V74h580"
        fill="none"
        stroke="#84604A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="530" y="538" width="660" height="20" rx="3" fill="#A87B5C" />
      <rect x="530" y="554" width="660" height="7" rx="2" fill="#84604A" />
      <rect x="520" y="34" width="680" height="8" rx="4" fill="#84604A" />
      <path
        d="M524 40h112q-6 90-34 170-24 70-22 118 6 130 8 246H528q10-150 4-270-10-130-8-264z"
        fill="#C98F88"
      />
      <path
        d="M552 44q8 140 0 264t2 262M584 44q-2 130-14 230t-4 296M612 44q-10 110-36 190"
        fill="none"
        stroke="#B47A76"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="534" y="322" width="50" height="11" rx="5" fill="#E0B878" />
      <path
        d="M1196 40h-112q6 90 34 170 24 70 22 118-6 130-8 246h60q-10-150-4-270 10-130 8-264z"
        fill="#C98F88"
      />
      <path
        d="M1168 44q-8 140 0 264t-2 262M1136 44q2 130 14 230t4 296M1108 44q10 110 36 190"
        fill="none"
        stroke="#B47A76"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="1136" y="322" width="50" height="11" rx="5" fill="#E0B878" />
      <g>
        <path d="M838 556l-8-44h62l-8 44z" fill="#B9715A" />
        <rect x="826" y="506" width="70" height="11" rx="3" fill="#CB846B" />
        <path
          d="M860 506q-4-40-26-56M861 506q2-50 4-74M862 506q8-36 32-48M858 506q-14-22-34-20M864 506q14-20 34-16"
          fill="none"
          stroke="#58806A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="832" cy="446" rx="9" ry="19" transform="rotate(-40 832 446)" fill="#7FA87F" />
        <ellipse cx="866" cy="426" rx="9" ry="19" transform="rotate(0 866 426)" fill="#7FA87F" />
        <ellipse cx="898" cy="454" rx="9" ry="19" transform="rotate(45 898 454)" fill="#7FA87F" />
        <ellipse cx="820" cy="484" rx="9" ry="19" transform="rotate(-75 820 484)" fill="#7FA87F" />
        <ellipse cx="902" cy="488" rx="9" ry="19" transform="rotate(75 902 488)" fill="#7FA87F" />
        <ellipse cx="846" cy="462" rx="9" ry="19" transform="rotate(-20 846 462)" fill="#7FA87F" />
        <ellipse cx="882" cy="470" rx="9" ry="19" transform="rotate(30 882 470)" fill="#7FA87F" />
      </g>
      <rect width="1440" height="900" fill="url(#gmanha)" />
      <rect x="488" y="706" width="952" height="20" rx="4" fill="#A5785C" />
      <rect x="500" y="724" width="940" height="180" fill="#815C48" />
      <path
        d="M540 760h170M790 784h230M1100 756h240"
        fill="none"
        stroke="#84604A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity=".6"
      />
      <rect x="700" y="748" width="290" height="70" rx="4" fill="#A5785C" />
      <circle cx="845" cy="783" r="8" fill="#E0B878" />
      <g className="cat">
        <path d="M618 706q-26-2-20-26 8-34 52-42 62-14 104 12 34 22 26 56z" fill="#C98B58" />
        <path
          d="M672 640q8 14 4 26M698 636q9 14 5 30M724 641q9 12 6 28"
          fill="none"
          stroke="#A96E42"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M590 706q-10-30 4-46l4-20 16 11q11-3 22 0l15-12 5 22q12 22-2 38-12 12-34 11-20 1-30-4z"
          fill="#DDA573"
          stroke="#B5764A"
          strokeWidth="2"
        />
        <path d="M600 650l2-6 8 6zM650 645l-2 8-7-5z" fill="#B5706A" />
        <path
          d="M606 676q6 5 12 0M632 676q6 5 12 0"
          fill="none"
          stroke="#5B3A2A"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M622 683h7l-3.500 4z" fill="#9C5650" />
        <path
          d="M625.500 687v3M600 688l-14-2M601 692l-13 3M650 688l14-2M649 692l13 3"
          fill="none"
          stroke="#8A5B3E"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M776 700q-40 16-98 6-20-4-14-12"
          fill="none"
          stroke="#B5764A"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M664 694l4 6"
          fill="none"
          stroke="#F0DCC0"
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g>
        <rect x="860" y="690" width="150" height="16" rx="2" fill="#8A5258" />
        <rect x="868" y="674" width="136" height="16" rx="2" fill="#D8C9A4" />
        <rect x="856" y="658" width="140" height="16" rx="2" fill="#55796F" />
        <rect x="880" y="658" width="8" height="16" fill="#E8C27A" />
        <rect x="884" y="690" width="8" height="16" fill="#E8C27A" />
      </g>
      <g>
        <path
          d="M970 628q20-2 18 13t-22 13"
          fill="none"
          stroke="#A9C6BE"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M920 616h52v34q0 8-8 8h-36q-8 0-8-8z" fill="#BBD4CB" />
        <path d="M920 616h52v6h-52z" fill="#8A5F42" />
        <path
          d="M934 604q-7-10 0-19t0-19M954 604q-7-10 0-19t0-19"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity=".28"
          className="steam"
        />
      </g>
      <rect x="1120" y="694" width="92" height="13" rx="6" fill="#3E5650" />
      <path
        d="M1166 696 1200 580 1092 500"
        fill="none"
        stroke="#4C6A62"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="1200" cy="580" r="8" fill="#E8C27A" />
      <path d="M1118 470q18 20 4 50l-22 48-108-48q30-52 78-58 30-4 48 8z" fill="#5E8478" />
      <path d="M992 520l108 48-3 7L989 527z" fill="#3E5650" />
    </svg>
  );
}
