import {validUrl} from '../term/dom.js';

export const isOpenAccess=course=>course.status==='open-access';
export const courseStatus=course=>isOpenAccess(course)?'open access':'archived';
export const findCourse=(courses,name)=>courses.find(course=>course.id===name||course.name===name);

export function buildCourses(catalog,documents){
  return catalog.courses.map(course=>{
    const prefix='coursework/'+course.id+'/';
    const assignments=isOpenAccess(course)?documents.flatMap(([path,text])=>{
      if(!path.startsWith(prefix))return [];
      const match=path.slice(prefix.length).match(/^(assignment-[^/]+)\.md$/);
      return match?[{name:match[1],url:text.split(/\r?\n/).map(x=>x.trim()).find(validUrl)||''}]:[];
    }).sort((a,b)=>a.name.localeCompare(b.name)):[];
    return {...course,assignments};
  });
}
