export const expenseGroups=["Operations","Professional fees","Exhibits","Events","Utilities","Other expenses"];
// All amounts are integer USD cents. The first row is January.
export const fields = ["income","expenses","dues","giving","grants","town","shop","refund","operating","exhibits","foundation","escrow","bank","ytdNet"];
export function checkReport(input, prior) {
  const {year, months} = input;
  if (!Number.isInteger(year) || year < 2000 || year > 2100 ||
      !Array.isArray(months) || !months.length || months.length > 12) throw Error("Invalid period");
  if (prior && (prior.year !== year || months.length < prior.months.length)) throw Error("Shorter report");
  let net = 0;
  const clean = months.map((row, i) => {
    if (!row || fields.some(k => !Number.isSafeInteger(row[k]) || Math.abs(row[k]) > 1e12))
      throw Error("Invalid amount");
    const {income,expenses,dues,giving,grants,town,shop,refund,operating,exhibits,foundation,bank,ytdNet} = row;
    net += income - expenses;
    if (income !== dues+giving+grants+town+shop+refund || bank !== operating+exhibits+foundation || net !== ytdNet)
      throw Error("Totals differ");
    if (prior?.months[i] && fields.some(k => row[k] !== prior.months[i][k])) throw Error("Revision");
    const cleanRow=Object.fromEntries(fields.map(k => [k,row[k]]));
    if(row.spending){
      const amounts=expenseGroups.map(k=>row.spending[k]);
      if(!amounts.every(Number.isSafeInteger)||amounts.reduce((a,b)=>a+b,0)!==expenses)throw Error("Expense breakdown");
      cleanRow.spending=Object.fromEntries(expenseGroups.map(k=>[k,row.spending[k]]));
      if(prior?.months[i]?.spending && expenseGroups.some(k=>prior.months[i].spending[k]!==row.spending[k]))throw Error("Revision");
    }
    return cleanRow;
  });
  return { year, months: clean };
}

