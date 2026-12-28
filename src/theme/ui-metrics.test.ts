import test from "node:test";
import assert from "node:assert/strict";
import {operationalLayout,dashboardColumns,TOUCH_TARGET} from "./ui-metrics";
test("short landscape layouts preserve catalog height with narrow navigation",()=>{
 const phone=operationalLayout(800,360);assert.equal(phone.wide,false);assert.equal(phone.sideNav,true);assert.equal(phone.navWidth,82);assert.equal(phone.padding,6);
 const tablet=operationalLayout(1280,800);assert.equal(tablet.wide,true);assert.equal(tablet.sideNav,true);assert.ok(tablet.panelWidth>=320);
 assert.equal(operationalLayout(600,360).sideNav,false);assert.equal(TOUCH_TARGET,48);
});
test("dashboard columns adapt to measured content width",()=>{assert.equal(dashboardColumns(1100),3);assert.equal(dashboardColumns(700),3);assert.equal(dashboardColumns(400),2);assert.equal(dashboardColumns(300),1);});
