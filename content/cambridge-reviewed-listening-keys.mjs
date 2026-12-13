import reviews from './cambridge-reviewed-listening-keys.json' with {type:'json'};
import {practiceOptionValue} from '../public/practice-core.mjs';

// Individually compared to the four Listening key pages in the supplied Cambridge 9 PDF.
export function applyCambridgeReviewedListeningKeys(papers){
 const byId=new Map(reviews.map(review=>[review.examId,review]));
 return papers.map(paper=>{
  const reviewed=byId.get(paper.id);
  if(!reviewed)return paper;
  if(!paper.provenance.sourceKeyPages.includes(reviewed.sourcePage))throw new Error(`Unexpected reviewed key source for ${paper.id}`);
  const sections=paper.sections.map(section=>{
   if(section.skill!=='listening')return section;
   if(section.keyStatus!=='unavailable'||section.questions.length!==reviewed.answers.length)throw new Error(`Unexpected key replacement for ${paper.id}`);
   const questions=section.questions.map((q,index)=>{
    const number=index+1,group=reviewed.unorderedGroups?.find(slots=>slots.includes(number));
    const compound=reviewed.compound?.[number];
    const acceptedAnswers=compound?.alternatives??reviewed.answers[index]?.split('|');
    if(!acceptedAnswers?.length||!q.id.endsWith('-q'+number)||q.options&&!acceptedAnswers.every(answer=>q.options.some(option=>practiceOptionValue(option)===answer)))throw new Error(`Incompatible reviewed question key ${q.id}`);
    if(compound&&q.type!=='text')throw new Error(`Expected a text control for both blanks of ${q.id}`);
    const answerGroup=group?q.id.replace(/-q\d+$/,'-reviewed-'+group[0]):undefined;
    return {...q,acceptedAnswers,...(answerGroup?{answerGroup}:{}),...(compound?{answerFieldCount:2,answerOrder:compound.eitherOrder?'any':'printed'}:{})};
   });
   const {keyStatus,sourceKeyHold,sourceNotice,...scored}=section;
   return {...scored,questions,sourceKeyReview:{page:reviewed.sourcePage,printedPage:reviewed.printedPage}};
  });
  return {...paper,sections};
 });
}
