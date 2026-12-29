/** From docs/design/sala-de-pericia/cenario/noite.svg, without the shelves. */
export function NightRoom({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="wnoite" gradientUnits="userSpaceOnUse" cx="1000" cy="600" r="950">
          <stop offset="0" stopColor="#34504A" />
          <stop offset="1" stopColor="#1C2F30" />
        </radialGradient>
        <linearGradient id="snoite" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24364C" />
          <stop offset=".85" stopColor="#71839A" />
        </linearGradient>
        <linearGradient id="conenoite" x1=".4" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor="#FFD890" stopOpacity=".5" />
          <stop offset="1" stopColor="#FFD890" stopOpacity=".04" />
        </linearGradient>
        <radialGradient id="gnoite" gradientUnits="userSpaceOnUse" cx="1010" cy="620" r="480">
          <stop offset="0" stopColor="#FFC878" stopOpacity="0.42" />
          <stop offset="1" stopColor="#FFC878" stopOpacity="0" />
        </radialGradient>
        <clipPath id="cnoite">
          <rect x="560" y="64" width="600" height="470" />
        </clipPath>
      </defs>
      <rect width="1440" height="900" fill="url(#wnoite)" />
      <path d="M0 652h1440" stroke="#523830" strokeWidth="7" opacity=".45" />
      <path d="M0 655h1440v245H0z" fill="#223A39" opacity=".6" />
      <g clipPath="url(#cnoite)">
        <rect x="560" y="64" width="600" height="470" fill="url(#snoite)" />
        <circle cx="1010" cy="150" r="30" fill="#EDE6CC" opacity=".9" />
        <circle cx="1010" cy="150" r="52" fill="#EDE6CC" opacity=".13" />
        <path d="M560 210q60-26 120 0 50-16 96 8 34 4 40 22H560z" fill="#fff" opacity="0.09" />
        <path d="M900 260q50-24 100-2 60-18 160 10v18H900z" fill="#fff" opacity="0.07" />
        <path d="M560 360Q700 270 850 346T1160 300v240H560z" fill="#4A6074" />
        <path d="M560 410Q720 340 880 396T1160 362v180H560z" fill="#364C5D" />
        <rect x="808" y="448" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.94" />
        <rect x="687" y="482" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.55" />
        <rect x="947" y="440" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.56" />
        <rect x="843" y="427" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.71" />
        <rect x="958" y="411" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.97" />
        <rect x="943" y="441" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.76" />
        <rect x="785" y="454" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.84" />
        <rect x="878" y="478" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.86" />
        <rect x="959" y="423" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.80" />
        <rect x="773" y="433" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.81" />
        <rect x="1070" y="476" width="4" height="5" rx="1" fill="#F6CF8B" opacity="1.00" />
        <rect x="643" y="418" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.64" />
        <rect x="1102" y="474" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.77" />
        <rect x="837" y="413" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.53" />
        <rect x="887" y="409" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.79" />
        <rect x="672" y="452" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.70" />
        <rect x="1031" y="441" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.79" />
        <rect x="1034" y="431" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.65" />
        <rect x="1044" y="446" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.73" />
        <rect x="828" y="428" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.97" />
        <rect x="757" y="484" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.51" />
        <rect x="989" y="432" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.94" />
        <rect x="1038" y="437" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.76" />
        <rect x="987" y="482" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.94" />
        <rect x="1011" y="464" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.90" />
        <rect x="647" y="449" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.83" />
        <rect x="736" y="457" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.89" />
        <rect x="661" y="415" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.90" />
        <rect x="1133" y="473" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.95" />
        <rect x="1069" y="455" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.60" />
        <rect x="922" y="485" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.78" />
        <rect x="1013" y="436" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.53" />
        <rect x="849" y="452" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.94" />
        <rect x="604" y="465" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.76" />
        <rect x="945" y="430" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.69" />
        <rect x="653" y="410" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.72" />
        <rect x="787" y="428" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.81" />
        <rect x="1071" y="479" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.67" />
        <rect x="816" y="463" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.96" />
        <rect x="740" y="479" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.59" />
        <rect x="1101" y="449" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.63" />
        <rect x="809" y="459" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.93" />
        <rect x="863" y="411" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.74" />
        <rect x="889" y="466" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.54" />
        <rect x="901" y="417" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.75" />
        <rect x="998" y="446" width="4" height="5" rx="1" fill="#F6CF8B" opacity="0.70" />
        <path d="M600 534V418l17-20 17 20V534z" fill="#263845" />
        <rect x="613" y="428" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M640 534V430l13-20 13 20V534z" fill="#263845" />
        <rect x="649" y="440" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M706 534V412l20-20 20 20V534z" fill="#263845" />
        <rect x="722" y="422" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M790 534V426l15-20 15 20V534z" fill="#263845" />
        <rect x="801" y="436" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M828 534V416l18-20 18 20V534z" fill="#263845" />
        <rect x="842" y="426" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M930 534V424l20-20 20 20V534z" fill="#263845" />
        <rect x="946" y="434" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M985 534V414l15-20 15 20V534z" fill="#263845" />
        <rect x="996" y="424" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M1050 534V428l21-20 21 20V534z" fill="#263845" />
        <rect x="1067" y="438" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path d="M1100 534V418l15-20 15 20V534z" fill="#263845" />
        <rect x="1111" y="428" width="7" height="9" rx="1" fill="#F6CF8B" />
        <path
          className="rain"
          d="M560 69l-4 19M750 16l-4 36M933 143l-4 22M1143 274l-4 40M1151 342l-4 17M1032 350l-4 29M874 79l-4 18M1089 183l-4 31M653 296l-4 16M771 20l-4 40M617 356l-4 19M953 350l-4 21M988 128l-4 22M639 15l-4 31M947 8l-4 18M918 328l-4 17M1159 312l-4 15M1031 161l-4 18M958 423l-4 26M632 9l-4 31M955 437l-4 34M899 499l-4 15M856 507l-4 39M967 287l-4 29M761 190l-4 35M1017 236l-4 36M942 160l-4 33M952 117l-4 14M1073 246l-4 32M1074 493l-4 25M1134 303l-4 15M873 267l-4 18M998 410l-4 33M1151 194l-4 15M629 377l-4 36M570 404l-4 28M652 199l-4 29M931 363l-4 29M628 431l-4 22M789 21l-4 15M564 77l-4 20M1100 39l-4 31M691 245l-4 38M830 156l-4 19M905 240l-4 32M1073 249l-4 23M688 60l-4 25M900 424l-4 25M989 246l-4 38M858 215l-4 30M998 6l-4 32M789 301l-4 26M1014 79l-4 37M1062 47l-4 32M1146 336l-4 19M817 433l-4 38M1134 307l-4 17M677 54l-4 27M843 71l-4 27M802 158l-4 16M1108 426l-4 22M1003 94l-4 29M757 507l-4 21M732 150l-4 39M698 490l-4 19M916 134l-4 33M1057 260l-4 15M602 9l-4 27M889 145l-4 24M927 496l-4 37"
          stroke="#C5D5E2"
          strokeWidth="1.600"
          opacity=".42"
        />
      </g>
      <path
        d="M560 64h600v470h-600z"
        fill="none"
        stroke="#7A5443"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M860 64v470M560 229h600"
        fill="none"
        stroke="#7A5443"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M570 525V74h580"
        fill="none"
        stroke="#523830"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="530" y="538" width="660" height="20" rx="3" fill="#7A5443" />
      <rect x="530" y="554" width="660" height="7" rx="2" fill="#523830" />
      <rect x="520" y="34" width="680" height="8" rx="4" fill="#523830" />
      <path
        d="M524 40h112q-6 90-34 170-24 70-22 118 6 130 8 246H528q10-150 4-270-10-130-8-264z"
        fill="#8A5258"
      />
      <path
        d="M552 44q8 140 0 264t2 262M584 44q-2 130-14 230t-4 296M612 44q-10 110-36 190"
        fill="none"
        stroke="#6E4048"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="534" y="322" width="50" height="11" rx="5" fill="#E0B878" />
      <path
        d="M1196 40h-112q6 90 34 170 24 70 22 118-6 130-8 246h60q-10-150-4-270 10-130 8-264z"
        fill="#8A5258"
      />
      <path
        d="M1168 44q-8 140 0 264t-2 262M1136 44q2 130 14 230t4 296M1108 44q10 110 36 190"
        fill="none"
        stroke="#6E4048"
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
        <ellipse cx="832" cy="446" rx="9" ry="19" transform="rotate(-40 832 446)" fill="#6F9A78" />
        <ellipse cx="866" cy="426" rx="9" ry="19" transform="rotate(0 866 426)" fill="#6F9A78" />
        <ellipse cx="898" cy="454" rx="9" ry="19" transform="rotate(45 898 454)" fill="#6F9A78" />
        <ellipse cx="820" cy="484" rx="9" ry="19" transform="rotate(-75 820 484)" fill="#6F9A78" />
        <ellipse cx="902" cy="488" rx="9" ry="19" transform="rotate(75 902 488)" fill="#6F9A78" />
        <ellipse cx="846" cy="462" rx="9" ry="19" transform="rotate(-20 846 462)" fill="#6F9A78" />
        <ellipse cx="882" cy="470" rx="9" ry="19" transform="rotate(30 882 470)" fill="#6F9A78" />
      </g>
      <rect width="1440" height="900" fill="url(#gnoite)" />
      <rect x="488" y="706" width="952" height="20" rx="4" fill="#6E4C3E" />
      <rect x="500" y="724" width="940" height="180" fill="#4D352D" />
      <path
        d="M540 760h170M790 784h230M1100 756h240"
        fill="none"
        stroke="#523830"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity=".6"
      />
      <rect x="700" y="748" width="290" height="70" rx="4" fill="#6E4C3E" />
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
      <g className="cone">
        <path d="M1000 526 856 706h390L1104 562z" fill="url(#conenoite)" />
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
      <ellipse cx="1046" cy="548" rx="30" ry="13" transform="rotate(24 1046 548)" fill="#FFE9B8" />
    </svg>
  );
}
