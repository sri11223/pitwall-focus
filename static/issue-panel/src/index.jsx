import React from 'react';
import ReactDOM from 'react-dom/client';
import '@atlaskit/css-reset';
import IssuePanel from './IssuePanel';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <IssuePanel />
  </React.StrictMode>
);
