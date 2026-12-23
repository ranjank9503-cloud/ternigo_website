#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { TernigoStack } from "../lib/ternigo-stack";

const app = new cdk.App();

const awsEnv = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || "ap-south-1",
};

new TernigoStack(app, "TernigoStack", {
  env: awsEnv,
  description: "Ternigo Trips — RDS PostgreSQL + App Runner API",
});
