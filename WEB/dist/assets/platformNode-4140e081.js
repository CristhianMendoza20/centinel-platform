function r(t){return t?.isPlatform===!0||t?.capabilities?.platform===!0}function e(t){return[...t].sort((o,s)=>{const a=r(o)?0:1,i=r(s)?0:1;return a-i})}export{r as i,e as s};
