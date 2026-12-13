import {STUDY_BOOKS} from '../public/study-books/catalog.mjs';
import foundation from '../public/study-books/mindset-foundation/index.json' with {type:'json'};
import level1 from '../public/study-books/mindset-1/index.json' with {type:'json'};
import level2 from '../public/study-books/mindset-2/index.json' with {type:'json'};
import level3 from '../public/study-books/mindset-3/index.json' with {type:'json'};
import listening from '../public/study-books/collins-listening/index.json' with {type:'json'};
import reading from '../public/study-books/collins-reading/index.json' with {type:'json'};
import speaking from '../public/study-books/collins-speaking/index.json' with {type:'json'};
import writing from '../public/study-books/collins-writing/index.json' with {type:'json'};
import grammar from '../public/study-books/collins-grammar/index.json' with {type:'json'};
import vocabulary from '../public/study-books/collins-vocabulary/index.json' with {type:'json'};

const indexes={
 'mindset-foundation':foundation,'mindset-1':level1,'mindset-2':level2,'mindset-3':level3,
 'collins-listening':listening,'collins-reading':reading,'collins-speaking':speaking,
 'collins-writing':writing,'collins-grammar':grammar,'collins-vocabulary':vocabulary
};

export const learnerBookIndexes=new Map(STUDY_BOOKS.filter(book=>!book.teacher).map(book=>{
 const index=indexes[book.book];
 return [book.book,{title:book.title.replace(' · ',' '),pages:new Map(index.pages.map(page=>[page.sourcePage??page.number,page]))}];
}));
