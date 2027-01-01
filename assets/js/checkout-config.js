// Éles Google Apps Script rendelésfogadó; a rendelési táblázat privát.
window.CheckoutConfig = {
  endpoint: "https://script.google.com/macros/s/AKfycbwn47dYZefgNahwJzdp9JgwlHAm7SkwFMxdF9Va5lKxZEpsROHrhZ9A9Lsa4UbMZwTLrQ/exec",
  glsBelow31Allowed: true,
  shipping: [
    {id:"pickup",label:"Személyes átvétel a Kriszta Virágműhelyben",carrier:"Személyes átvétel",fee:0,codFee:0,payments:["transfer","cod"],address:"none"},
    {id:"mpl-post",label:"Magyar Posta – postán maradó",carrier:"Magyar Posta",fee:1490,codFee:610,payments:["transfer","cod"],address:"post"},
    {id:"mpl-home",label:"Magyar Posta – házhoz szállítás",carrier:"Magyar Posta",fee:2100,codFee:700,payments:["transfer","cod"],address:"home"},
    {id:"gls",label:"GLS – házhoz szállítás",carrier:"GLS",fee:null,codFee:650,payments:["transfer","cod"],address:"home",weightBased:true}
  ]
};
