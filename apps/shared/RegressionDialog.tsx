import React from 'react';
import {Models} from './Models.tsx';
import type {ClassicOptions} from './modelResults.ts';

type RegressionDialogProps = Omit<React.ComponentProps<typeof Models>, 'view'> & {
  view?:
    | {fields: string[]; options: ClassicOptions & {classic?: boolean}}
    | React.ComponentProps<typeof Models>['view'];
  fieldOrder: string[];
  activeWeights: string;
  reportLog: string[];
};

// Both project formats open the same editor. Classic views keep their row
// outputs and options, while spreg views restore the serialized recipe.
export function RegressionDialog({view,fieldOrder,reportLog,activeWeights,...props}:RegressionDialogProps){
  const classic=view&&'classic' in view.options&&view.options.classic?view.options:undefined;
  return <Models {...props} view={classic?undefined:view as React.ComponentProps<typeof Models>['view']}
    regression={{fieldOrder,reportLog,activeWeights,classic,fields:classic?view?.fields:undefined}}/>;
}
