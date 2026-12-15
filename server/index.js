import path from 'node:path';
import process from 'node:process';
import {restafary} from 'restafary';
import {socketFile} from 'socket-file';
import {Router} from 'express';
import currify from 'currify';
import resolvePath from './resolve-path.js';
import editFn from './edit.js';

const {assign} = Object;

const __dirname = import.meta.dirname;
const isUndefined = (a) => typeof a === 'undefined';
const DIR_ROOT = path.normalize(`${__dirname}/..`);
const deepwordMiddleware = currify(_deepwordMiddleware);
const optionsFn = currify(configFn);
const restafaryFn = currify(_restafaryFn);

const isFn = (a) => typeof a === 'function';
const maybe = (fn) => {
    if (isFn(fn))
        return fn();
    
    return fn;
};

const isDev = process.env.NODE_ENV === 'development';

const cut = currify((prefix, req, res, next) => {
    req.url = req.url.replace(prefix, '');
    next();
});

export function deepword(options) {
    options = options || {};
    
    const router = Router();
    const {prefix = '/deepword', root} = options;
    
    router
        .route(`${prefix}/*path`)
        .all(cut(prefix))
        .get(deepwordMiddleware(prefix))
        .get(optionsFn(options))
        .get(monaco)
        .get(editFn)
        .get(restafaryFn(root))
        .get(staticFn)
        .put(restafaryFn(root));
    
    return router;
}

export const listen = (socket, options) => {
    options = options || {};
    
    const {
        root = '/',
        auth,
        prefixSocket = '/deepword',
    } = options;
    
    return socketFile(socket, {
        root: maybe(root),
        auth,
        prefix: prefixSocket,
    });
};

assign(deepword, {
    listen,
});

function checkOption(isOption) {
    if (isFn(isOption))
        return isOption();
    
    if (isUndefined(isOption))
        return true;
    
    return isOption;
}

function _deepwordMiddleware(prefix, req, res, next) {
    const regExp = /^\/deepword\.js(\.map)?$/;
    
    if (regExp.test(req.url))
        req.url = '/dist' + req.url;
    
    if (isDev)
        req.url = req.url.replace(/^\/dist\//, '/dist-dev/');
    
    next();
}

function configFn(o, req, res, next) {
    const online = checkOption(o.online);
    const diff = checkOption(o.diff);
    const zip = checkOption(o.zip);
    
    if (req.url.indexOf('/options.json'))
        return next();
    
    res
        .type('json')
        .send({
            diff,
            zip,
            online,
        });
}

function _restafaryFn(root, req, res, next) {
    const {url} = req;
    const api = '/api/v1/fs';
    
    if (url.indexOf(api))
        return next();
    
    const restafaryFunc = restafary({
        prefix: api,
        root: maybe(root),
    });
    
    restafaryFunc(req, res, next);
}

function monaco(req, res, next) {
    if (req.url.indexOf('/monaco'))
        return next();
    
    const sendFile = res.sendFile.bind(res);
    
    const replace = (path) => req.url.replace('/monaco', path);
    const sendError = (error) => res
        .status(404)
        .send(error);
    
    resolvePath('monaco-editor')
        .then(replace)
        .then(sendFile)
        .catch(sendError);
}

function staticFn(req, res) {
    const file = path.normalize(DIR_ROOT + req.url);
    const sep = DIR_ROOT.endsWith(path.sep) ? '' : path.sep;
    
    if (file !== DIR_ROOT && !file.startsWith(DIR_ROOT + sep))
        return res.sendStatus(404);
    
    res.sendFile(file);
}
